import "@testing-library/jest-dom";
import { loadTranslations } from "./data/translations";
import { SUPPORTED_LANGUAGES } from "./utils/language";

// v aplikaci se jazyky stahují až při použití; testy je mají připravené předem, aby texty byly hned k dispozici
await Promise.all(SUPPORTED_LANGUAGES.map(loadTranslations));
