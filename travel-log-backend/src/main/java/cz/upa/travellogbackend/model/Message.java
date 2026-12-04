package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
soukromá zpráva v konverzaci: text, obrázek nebo sdílená cesta (aspoň jedno z toho)
*/
@Entity
@Table(name = "messages")
public class Message {

    public static final int MAX_LENGTH = 2000;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id")
    private Conversation conversation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_id")
    private User sender;

    @Column(length = MAX_LENGTH)
    private String body;

    // relativní cesta obrázku v úložišti (ven se posílá jen podepsaný odkaz)
    @Column(name = "image_path")
    private String imagePath;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trip_id")
    private UserVisitedCountry trip;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Message() {}

    public Message(Conversation conversation, User sender, String body, String imagePath, UserVisitedCountry trip) {
        this.conversation = conversation;
        this.sender = sender;
        this.body = body;
        this.imagePath = imagePath;
        this.trip = trip;
    }

    public Long getId() { return id; }
    public Conversation getConversation() { return conversation; }
    public User getSender() { return sender; }
    public String getBody() { return body; }
    public String getImagePath() { return imagePath; }
    public UserVisitedCountry getTrip() { return trip; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
