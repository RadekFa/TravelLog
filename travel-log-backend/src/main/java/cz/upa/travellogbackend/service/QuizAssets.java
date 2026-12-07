package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.exception.NotFoundException;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.regex.Pattern;

/*
obsah kvízu, který musí znát server, aby otázka neprozradila odpověď
- názvy hlavních měst: kdyby aplikace dostala ISO kód města i státu, odpověď by byla jen porovnání kódů;
  soubory quiz/capitals_{jazyk}.properties se generují z překladů frontendu
  (travel-log/scripts/export-quiz-capitals.cjs), shodu hlídá test frontendu
- vlajky: adresa /flags/{iso}.svg by stát prozradila, proto je vydává server bez textových metadat;
  soubory se při sestavení kopírují z travel-log/public/flags (pom.xml)
*/
@Component
public class QuizAssets {

    static final List<String> LANGUAGES = List.of("cs", "en", "es", "de");
    private static final String DEFAULT_LANGUAGE = "en";
    // titulky („Flag of Nepal“), popisy, metadata a komentáře ve vlajkách by stát prozradily
    private static final Pattern TEXT_ELEMENTS = Pattern.compile("(?s)<!--.*?-->|<(title|desc|metadata)\\b[^>]*?(/>|>.*?</\\1\\s*>)");
    private static final Pattern ISO_CODE = Pattern.compile("[a-z]{2}");

    private final Map<String, Properties> capitals = new HashMap<>();

    public QuizAssets() {
        for (String language : LANGUAGES) {
            Properties names = new Properties();
            try (InputStream in = new ClassPathResource("quiz/capitals_" + language + ".properties").getInputStream();
                 Reader reader = new InputStreamReader(in, StandardCharsets.UTF_8)) {
                names.load(reader);
            } catch (IOException e) {
                throw new UncheckedIOException("Missing quiz capitals for " + language, e);
            }
            capitals.put(language, names);
        }
    }

    // podporovaný jazyk aplikace, jinak angličtina
    public String language(String requested) {
        return requested != null && LANGUAGES.contains(requested) ? requested : DEFAULT_LANGUAGE;
    }

    public String capital(String language, String isoCode) {
        String name = capitals.get(language(language)).getProperty(isoCode);
        return name != null ? name : capitals.get(DEFAULT_LANGUAGE).getProperty(isoCode, isoCode);
    }

    public byte[] flag(String isoCode) {
        ClassPathResource resource = new ClassPathResource("quiz-flags/" + isoCode + ".svg");
        if (!ISO_CODE.matcher(isoCode).matches() || !resource.exists()) {
            throw new NotFoundException("Flag not found");
        }
        try (InputStream in = resource.getInputStream()) {
            return withoutText(new String(in.readAllBytes(), StandardCharsets.UTF_8)).getBytes(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read flag", e);
        }
    }

    static String withoutText(String svg) {
        return TEXT_ELEMENTS.matcher(svg).replaceAll("");
    }
}
