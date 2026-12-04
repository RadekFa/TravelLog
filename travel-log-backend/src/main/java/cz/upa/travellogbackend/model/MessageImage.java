package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

// obrázek ve zprávě (zpráva jich může mít několik – album); ven se posílá jen podepsaný odkaz
@Entity
@Table(name = "message_images")
public class MessageImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_id")
    private Message message;

    // relativní cesta v úložišti
    @Column(name = "image_path", nullable = false)
    private String imagePath;

    // pořadí v albu (od nuly)
    @Column(nullable = false)
    private int position;

    protected MessageImage() {}

    MessageImage(Message message, String imagePath, int position) {
        this.message = message;
        this.imagePath = imagePath;
        this.position = position;
    }

    public Long getId() { return id; }
    public String getImagePath() { return imagePath; }
    public int getPosition() { return position; }
}
