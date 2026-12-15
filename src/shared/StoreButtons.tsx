import appStore from "./assets/app-store-badge.png";
import playStore from "./assets/google-play-badge.png";

// Links to the mobile app. APP_STORE_URL is still a "#" placeholder until the App Store link is provided.
export const APP_STORE_URL = "#";
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.igicsa&hl=en";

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
