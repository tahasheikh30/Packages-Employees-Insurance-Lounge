import appStoreBlack from "./assets/app-store-black.png";
import appStoreWhite from "./assets/app-store-white.png";
import playStoreBlack from "./assets/google-play-black.png";
import playStoreWhite from "./assets/google-play-white.png";

export const APP_STORE_URL = "https://apps.apple.com/us/app/igi-general-insurance/id6766212262";
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.igicsa&hl=en";

// Each button has a black badge (shown in light mode) and a white badge (shown in dark mode); theme.css picks one.
function Badge({ href, label, black, white }: { href: string; label: string; black: string; white: string }) {
  return (
    <a className="store-btn" href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
      <img className="sb-black" src={black} alt="" height={48} />
      <img className="sb-white" src={white} alt="" height={48} />
    </a>
  );
}

export function StoreButtons() {
  return (
    <div className="store-btns">
      <Badge href={PLAY_STORE_URL} label="Get the Insurance Lounge app on Google Play" black={playStoreBlack} white={playStoreWhite} />
      <Badge href={APP_STORE_URL} label="Download the Insurance Lounge app on the App Store" black={appStoreBlack} white={appStoreWhite} />
    </div>
  );
}
