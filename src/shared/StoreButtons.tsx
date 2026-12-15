import appStore from "./assets/app-store-badge.png";
import playStore from "./assets/google-play-badge.png";

// Links to the mobile app. Replace the "#" placeholders with the real store URLs.
export const APP_STORE_URL = "#";
export const PLAY_STORE_URL = "#";

export function StoreButtons() {
  return (
    <div className="store-btns">
      <a className="store-btn" href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="Get the Insurance Lounge app on Google Play">
        <img src={playStore} alt="" width={720} height={234} />
      </a>
      <a className="store-btn" href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="Download the Insurance Lounge app on the App Store">
        <img src={appStore} alt="" width={720} height={234} />
      </a>
    </div>
  );
}
