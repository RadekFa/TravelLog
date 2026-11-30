package cz.upa.travellogbackend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/*
entita fotografie připojené k cestě
samotný soubor je v úložišti na disku, entita uchovává jeho relativní cestu a metadata
popisek je volitelný a uživatel ho může dodatečně upravit
fotku lze připojit k zápisku v deníku cesty
*/
@Entity
@Table(name = "trip_photos")
public class TripPhoto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id")
    private UserVisitedCountry visit;

    @Column(name = "file_path", nullable = false, unique = true)
    private String filePath;

    @Column(name = "content_type", nullable = false)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    private String caption;

    // zápisek deníku, ke kterému fotka patří (nepovinné; fotka zůstává v galerii cesty)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "entry_id")
    private TripEntry entry;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public TripPhoto() {}

    public Long getId() { return id; }
    public UserVisitedCountry getVisit() { return visit; }
    public void setVisit(UserVisitedCountry visit) { this.visit = visit; }
    public String getFilePath() { return filePath; }
    public void setFilePath(String filePath) { this.filePath = filePath; }
    public String getContentType() { return contentType; }
    // galerie cesty obsahuje fotky i videa; rozlišují se typem obsahu
    public boolean isVideo() { return contentType != null && contentType.startsWith("video/"); }
    public void setContentType(String contentType) { this.contentType = contentType; }
    public long getSizeBytes() { return sizeBytes; }
    public void setSizeBytes(long sizeBytes) { this.sizeBytes = sizeBytes; }
    public String getCaption() { return caption; }
    public void setCaption(String caption) { this.caption = caption; }
    public TripEntry getEntry() { return entry; }
    public void setEntry(TripEntry entry) { this.entry = entry; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
