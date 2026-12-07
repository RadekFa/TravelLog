package cz.upa.travellogbackend.model;

import org.hibernate.annotations.BatchSize;

import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
soukromá zpráva v konverzaci: text, obrázky (album) nebo sdílená cesta (aspoň jedno z toho)
- může odpovídat na jinou zprávu konverzace (citace)
- odesílatel ji může smazat: obsah zmizí, v konverzaci zůstane „smazáno“
- účastníci na ni reagují (každý jednou reakcí)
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

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reply_to_id")
    private Message replyTo;

    @OneToMany(mappedBy = "message", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    @BatchSize(size = 64)
    private List<MessageReaction> reactions = new ArrayList<>();

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Message() {}

    public Message(Conversation conversation, User sender, String body, List<String> imagePaths, UserVisitedCountry trip,
                   Message replyTo) {
        this.conversation = conversation;
        this.sender = sender;
        this.body = body;
        this.trip = trip;
        this.replyTo = replyTo;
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
    public Message getReplyTo() { return replyTo; }
    public List<MessageReaction> getReactions() { return reactions; }
    public boolean isDeleted() { return deletedAt != null; }
    public LocalDateTime getCreatedAt() { return createdAt; }

    // nastaví nebo změní reakci uživatele (existující se mění na místě – unikátní dvojice zpráva + uživatel)
    public void react(User user, String reaction) {
        reactions.stream().filter(r -> r.getUser().getId().equals(user.getId())).findFirst()
                .ifPresentOrElse(r -> r.setReaction(reaction), () -> reactions.add(new MessageReaction(this, user, reaction)));
    }

    public boolean unreact(User user) {
        return reactions.removeIf(r -> r.getUser().getId().equals(user.getId()));
    }

    // smazání odesílatelem: obsah i reakce zmizí, vrací cesty obrázků ke smazání z úložiště
    public List<String> delete() {
        List<String> paths = images.stream().map(MessageImage::getImagePath).toList();
        images.clear();
        reactions.clear();
        body = null;
        trip = null;
        replyTo = null;
        deletedAt = LocalDateTime.now();
        return paths;
    }
}
