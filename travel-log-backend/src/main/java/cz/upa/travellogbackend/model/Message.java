package cz.upa.travellogbackend.model;

import org.hibernate.annotations.BatchSize;

import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
soukromá zpráva v konverzaci: text, obrázky (album) nebo sdílená cesta (aspoň jedno z toho)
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

    // obrázky v pořadí výběru; u stránky zpráv se načtou dávkově jedním dotazem
    @OneToMany(mappedBy = "message", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    @BatchSize(size = 64)
    private List<MessageImage> images = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trip_id")
    private UserVisitedCountry trip;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Message() {}

    public Message(Conversation conversation, User sender, String body, List<String> imagePaths, UserVisitedCountry trip) {
        this.conversation = conversation;
        this.sender = sender;
        this.body = body;
        this.trip = trip;
        for (int i = 0; i < imagePaths.size(); i++) {
            images.add(new MessageImage(this, imagePaths.get(i), i));
        }
    }

    public Long getId() { return id; }
    public Conversation getConversation() { return conversation; }
    public User getSender() { return sender; }
    public String getBody() { return body; }
    public List<MessageImage> getImages() { return images; }
    public UserVisitedCountry getTrip() { return trip; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
