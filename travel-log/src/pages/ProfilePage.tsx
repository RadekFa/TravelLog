import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Settings, Sparkles, BookUser, ZoomIn, ZoomOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import { useLanguage } from "../context/LanguageContext"; // Import lokalizace
import { useAlertToast } from "../context/AlertToastContext";
import UserStats from '../components/UserStats';
import TaggedTrips from '../components/TaggedTrips';
import OwnFollowCounts from '../components/OwnFollowCounts';
import TravelCalendar from "../components/TravelCalendar";
import ProfileCountries from '../components/ProfileCountries';
import ContinentStats from '../components/ContinentStats';
import YearInReview from '../components/YearInReview';
import { useTrips } from "../context/TripContext";
import { startedTrips } from "../utils/tripStatus";
import { gamificationApi, type Level } from "../services/gamificationApi";
import { useCountries } from "../utils/useCountries";
import { API_URL } from "../config/api";
import { initialsAvatar } from "../utils/avatar";
import { cropTransform } from "../utils/image";
import Modal from "../components/Modal";
import "../styles/pagesStyles/ProfilePage.scss";

const ProfilePage = () => {
  const { user, token } = useAuth();
  const { settings, uploadProfilePicture, removeProfilePicture } = useSettings();
  const { t, lang } = useLanguage();
  const { showAlert } = useAlertToast();
  const { trips } = useTrips();
  const [level, setLevel] = useState<Level | null>(null);
  // číselník států pro přehled kontinentů (bez něj se přehled jen neukáže)
  const { countries: allCountries } = useCountries();

  // úroveň se přepočítá po každé změně cest (body za státy, cesty a úspěchy)
  useEffect(() => {
    let ignore = false;
    gamificationApi.level(token)
      .then((data) => { if (!ignore) setLevel(data); })
      .catch((error) => console.error("Level load failed:", error));
    return () => { ignore = true; };
  }, [token, trips]);

  // Stavy pro ovládání modálních oken a souborů
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  // Stavy pro transformaci (Zoom a Pan)
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  // Fix pro "UN" -> pokud chybí celé jméno, použije se username, případně fallback "User"
  const safeNameForAvatar = user.fullName || user.username || t('profile.user_fallback');
  // bez vlastní fotky se zobrazí iniciály vykreslené v prohlížeči (jméno se neposílá žádné cizí službě)
  const avatarUrl = settings.profilePictureUrl ? `${API_URL}${settings.profilePictureUrl}` : initialsAvatar(safeNameForAvatar);

  const handleAvatarClick = () => {
    setConfirmRemove(false);
    setIsMenuOpen(true);
  };

  const triggerFileInput = () => {
    setIsMenuOpen(false);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setZoom(1);
        setOffset({ x: 0, y: 0 }); // Reset pozice pro nový obrázek
        setIsCropOpen(true);
      };
      reader.readAsDataURL(file);
    }
    event.target.value = '';
  };

  // Odstranění fotky (Návrat k výchozímu stavu generovanému z iniciálů)
  const handleRemovePhoto = async () => {
    setIsMenuOpen(false);
    setConfirmRemove(false);
    try {
      await removeProfilePicture();
    } catch {
      showAlert(t('common.action_failed'), 'error');
    }
  };

  // LOGIKA POSUNU (DRAG & PAN)
  const handleStartDrag = (clientX: number, clientY: number) => {
    setIsDragging(true);
    setDragStart({ x: clientX - offset.x, y: clientY - offset.y });
  };

  const handleMoveDrag = (clientX: number, clientY: number) => {
    if (!isDragging) return;
    setOffset({
      x: clientX - dragStart.x,
      y: clientY - dragStart.y
    });
  };

  const handleStopDrag = () => {
    setIsDragging(false);
  };

  // DYNAMICKÝ OŘEZ POMOCÍ HTML5 CANVAS (výsledek se nahraje jako soubor JPEG)
  const handleSaveCroppedPhoto = () => {
    if (!selectedImage) return;

    const img = new Image();
    img.src = selectedImage;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      // Cílová velikost čtvercového ořezu (dvojnásobek zobrazené velikosti kvůli displejům s vysokým rozlišením)
      const targetSize = 400;
      canvas.width = targetSize;
      canvas.height = targetSize;

      if (ctx) {
        // JPEG nemá průhlednost – případný okraj mimo fotku bude bílý, ne černý
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetSize, targetSize);

        // Stejná transformace jako náhled v editoru: CSS "translate(x, y) scale(zoom)" kolem středu masky,
        // tj. posun se NEnásobí přiblížením. Proto se na plátně nejdřív posouvá a teprve pak zvětšuje.
        const transform = cropTransform(targetSize, 220, zoom, offset); // maska v editoru má 220 px
        ctx.translate(transform.translateX, transform.translateY);
        ctx.scale(transform.scale, transform.scale);

        // Zrcadlení chování CSS "object-fit: cover" pro zachování proporcí stran
        const imgRatio = img.width / img.height;
        let dWidth = 220;
        let dHeight = 220;

        if (imgRatio > 1) {
          dWidth = 220 * imgRatio;
        } else {
          dHeight = 220 / imgRatio;
        }

        ctx.drawImage(img, -dWidth / 2, -dHeight / 2, dWidth, dHeight);

        // Export do komprimovaného formátu JPEG a nahrání na server
        canvas.toBlob((blob) => {
          if (!blob) return;
          uploadProfilePicture(blob).catch(() => showAlert(t('profile.avatar_upload_failed'), 'error'));
        }, "image/jpeg", 0.85);

        setIsCropOpen(false);
        setSelectedImage(null);
      }
    };
  };

  // zavření ořezu bez uložení (tlačítko Zpět i Escape)
  const cancelCrop = () => {
    setIsCropOpen(false);
    setSelectedImage(null);
  };

  const xpInLevel = level ? level.xp - level.levelStartXp : 0;
  const xpForLevel = level ? level.nextLevelXp - level.levelStartXp : 1;

  return (
    <div className="profile-page">
      <div className="page">
        <section className="profile-hero fade-in-up">
          <Link to="/settings" className="icon-btn icon-btn-glass profile-settings" aria-label={t('settings.title')}>
            <Settings size={20} />
          </Link>

          <button type="button" className="avatar-wrapper" onClick={handleAvatarClick} aria-label={t('profile.change_title')}>
            <img src={avatarUrl} alt={t('profile.avatar_alt')} className="avatar" />
            <span className="avatar-overlay"><Camera size={22} /></span>
            {level && <span className="avatar-level" aria-label={t('gamification.level', { level: level.level })}>{level.level}</span>}
          </button>

          <input
            type="file"
            accept="image/png, image/jpeg, image/webp"
            ref={fileInputRef}
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <div className="profile-identity">
            <h1>{user.fullName || user.username}</h1>
            <p className="profile-username">@{user.username}</p>
            <OwnFollowCounts />
            <div className="profile-badges">
              {level && <span className="chip chip-glass profile-rank"><Sparkles size={13} /> {t(`gamification.rank_${level.rank}`)}</span>}
              <Link to="/passport" className="chip chip-glass profile-passport-link"><BookUser size={13} /> {t('passport.title')}</Link>
            </div>
          </div>

          {level && (
            <div className="profile-xp">
              <div className="profile-xp-row">
                <strong>{t('gamification.level', { level: level.level })}</strong>
                <span>{t('gamification.xp_total', { xp: level.xp.toLocaleString(lang) })}</span>
              </div>
              <div className="profile-xp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={xpForLevel} aria-valuenow={xpInLevel}
                   aria-label={t('gamification.level', { level: level.level })}>
                <span style={{ width: `${Math.min(100, (xpInLevel / xpForLevel) * 100)}%` }} />
              </div>
              <span className="profile-xp-next">
                {t('gamification.xp_to_next', { xp: (level.nextLevelXp - level.xp).toLocaleString(lang), level: level.level + 1 })}
              </span>
            </div>
          )}
        </section>

        <UserStats />

        <YearInReview />

        <div className="section-title"><h2>{t('main_page.continents_title')}</h2></div>
        {allCountries && <ContinentStats visitedCountries={startedTrips(trips).map((trip) => trip.country)} allCountries={allCountries} />}

        <TravelCalendar />

        <TaggedTrips />

        <ProfileCountries />
      </div>


      {/* MODÁLNÍ MENU: Volby obrázku */}
      {isMenuOpen && (
        <Modal onClose={() => setIsMenuOpen(false)} labelledBy="avatar-menu-title" className="dialog avatar-menu">
          {confirmRemove ? (
            // odebrání fotky se potvrzuje přímo v nabídce (vrátit ji jde jen novým nahráním)
            <>
              <div className="menu-header">
                <h2 id="avatar-menu-title">{t('profile.remove_current')}</h2>
                <p>{t('profile.remove_confirm')}</p>
              </div>
              <button className="menu-action red" onClick={handleRemovePhoto} autoFocus>{t('common.remove')}</button>
              <button className="menu-action cancel" onClick={() => setConfirmRemove(false)}>{t('profile.cancel')}</button>
            </>
          ) : (
            <>
              <div className="menu-header">
                <h2 id="avatar-menu-title">{t('profile.change_title')}</h2>
              </div>
              <button className="menu-action blue" onClick={triggerFileInput}>{t('profile.upload_new')}</button>

              {settings.profilePictureUrl && (
                <button className="menu-action red" onClick={() => setConfirmRemove(true)}>{t('profile.remove_current')}</button>
              )}

              <button className="menu-action cancel" onClick={() => setIsMenuOpen(false)}>{t('profile.cancel')}</button>
            </>
          )}
        </Modal>
      )}

      {/* MODÁLNÍ EDITOR: Posun a Měřítko (Pan & Zoom) */}
      {isCropOpen && (
        <Modal onClose={cancelCrop} labelledBy="avatar-crop-title" className="dialog avatar-crop" closeOnBackdrop={false}>
          <h2 id="avatar-crop-title">{t('profile.edit_title')}</h2>

          {/* Interaktivní zóna pro posouvání obrázku */}
          <div
            className="crop-preview-container"
            onMouseDown={(e) => handleStartDrag(e.clientX, e.clientY)}
            onMouseMove={(e) => handleMoveDrag(e.clientX, e.clientY)}
            onMouseUp={handleStopDrag}
            onMouseLeave={handleStopDrag}
            onTouchStart={(e) => handleStartDrag(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchMove={(e) => handleMoveDrag(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchEnd={handleStopDrag}
          >
            <div className="circular-mask">
              {selectedImage && (
                <img
                  src={selectedImage}
                  alt={t('profile.editor_alt')}
                  style={{
                    transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                    cursor: isDragging ? 'grabbing' : 'grab'
                  }}
                  className="image-to-crop"
                  draggable={false} // Vypnutí nativního HTML5 drag-and-dropu obrázků
                />
              )}
            </div>
          </div>

          {/* Slider pro změnu přiblížení */}
          <div className="zoom-slider-wrapper">
            <ZoomOut size={18} aria-hidden />
            <input
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="zoom-slider"
              aria-label={t('profile.zoom_label')}
            />
            <ZoomIn size={20} aria-hidden />
          </div>

          <div className="dialog-actions">
            <button type="button" className="btn btn-secondary" onClick={cancelCrop}>{t('profile.back')}</button>
            <button type="button" className="btn btn-primary" onClick={handleSaveCroppedPhoto}>{t('profile.save')}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default ProfilePage;