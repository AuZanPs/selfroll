/**
 * The one door to the icon set: Hugeicons Free (core-free-icons +
 * @hugeicons/react). Screens import icons from here, never from the package,
 * so a swap or rename happens in this file only.
 */
import { createContext, useContext, type ComponentType, type SVGProps } from 'react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Add01Icon,
  Alert02Icon,
  Analytics01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowReloadHorizontalIcon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  Calendar03Icon,
  Camera01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CloudUploadIcon,
  Copy01Icon,
  CreditCardIcon,
  DashboardSquare01Icon,
  Delete02Icon,
  Download04Icon,
  Folder01Icon,
  HardDriveIcon,
  Image01Icon,
  InformationCircleIcon,
  InstagramIcon as HugeInstagramIcon,
  Link01Icon,
  Location01Icon,
  LockIcon as HugeLockIcon,
  Logout01Icon,
  Menu01Icon,
  Moon02Icon,
  MoreHorizontalIcon,
  PackageIcon as HugePackageIcon,
  PencilEdit01Icon,
  PrinterIcon as HugePrinterIcon,
  QrCodeIcon as HugeQrCodeIcon,
  Search01Icon,
  SentIcon,
  Settings01Icon,
  Share08Icon,
  SmartPhone01Icon,
  Sun03Icon,
  Tick02Icon,
  Timer02Icon,
  UserGroupIcon,
  UserIcon as HugeUserIcon,
  ViewIcon,
  WhatsappIcon as HugeWhatsappIcon,
  ZipIcon as HugeZipIcon,
} from '@hugeicons/core-free-icons';

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'color' | 'ref'> & {
  size?: number | string;
  strokeWidth?: number;
  color?: string;
};
export type Icon = ComponentType<IconProps>;

export const IconContext = createContext<{ size: number | string; strokeWidth: number }>({
  size: '1.25em',
  strokeWidth: 1.75,
});

function wrap(data: IconSvgElement): Icon {
  function KliseIcon({ size, strokeWidth, color, ...rest }: IconProps) {
    const ctx = useContext(IconContext);
    return (
      <HugeiconsIcon
        icon={data}
        size={size ?? ctx.size}
        strokeWidth={strokeWidth ?? ctx.strokeWidth}
        color={color ?? 'currentColor'}
        aria-hidden={rest['aria-label'] ? undefined : true}
        {...rest}
      />
    );
  }
  return KliseIcon;
}

export const PlusIcon = wrap(Add01Icon);
export const AlertIcon = wrap(Alert02Icon);
export const ChartIcon = wrap(Analytics01Icon);
export const ChevronDownIcon = wrap(ArrowDown01Icon);
export const ChevronLeftIcon = wrap(ArrowLeft01Icon);
export const ChevronRightIcon = wrap(ArrowRight01Icon);
export const ArrowLeftIcon = wrap(ArrowLeft02Icon);
export const ArrowRightIcon = wrap(ArrowRight02Icon);
export const ExternalIcon = wrap(ArrowUpRight01Icon);
export const RetryIcon = wrap(ArrowReloadHorizontalIcon);
export const CalendarIcon = wrap(Calendar03Icon);
export const CameraIcon = wrap(Camera01Icon);
export const XIcon = wrap(Cancel01Icon);
export const CheckCircleIcon = wrap(CheckmarkCircle02Icon);
export const ClockIcon = wrap(Clock01Icon);
export const UploadIcon = wrap(CloudUploadIcon);
export const CopyIcon = wrap(Copy01Icon);
export const CardIcon = wrap(CreditCardIcon);
export const DashboardIcon = wrap(DashboardSquare01Icon);
export const TrashIcon = wrap(Delete02Icon);
export const DownloadIcon = wrap(Download04Icon);
export const FolderIcon = wrap(Folder01Icon);
export const StorageIcon = wrap(HardDriveIcon);
export const ImageIcon = wrap(Image01Icon);
export const InfoIcon = wrap(InformationCircleIcon);
export const InstagramIcon = wrap(HugeInstagramIcon);
export const LinkIcon = wrap(Link01Icon);
export const PinIcon = wrap(Location01Icon);
export const LockIcon = wrap(HugeLockIcon);
export const LogOutIcon = wrap(Logout01Icon);
export const MenuIcon = wrap(Menu01Icon);
export const MoonIcon = wrap(Moon02Icon);
export const MoreIcon = wrap(MoreHorizontalIcon);
export const PackageIcon = wrap(HugePackageIcon);
export const EditIcon = wrap(PencilEdit01Icon);
export const PrinterIcon = wrap(HugePrinterIcon);
export const QrIcon = wrap(HugeQrCodeIcon);
export const SearchIcon = wrap(Search01Icon);
export const PaperPlaneIcon = wrap(SentIcon);
export const SettingsIcon = wrap(Settings01Icon);
export const ShareIcon = wrap(Share08Icon);
export const PhoneIcon = wrap(SmartPhone01Icon);
export const SunIcon = wrap(Sun03Icon);
export const CheckIcon = wrap(Tick02Icon);
export const TimerIcon = wrap(Timer02Icon);
export const PeopleIcon = wrap(UserGroupIcon);
export const UserIcon = wrap(HugeUserIcon);
export const EyeIcon = wrap(ViewIcon);
export const WhatsappIcon = wrap(HugeWhatsappIcon);
export const ZipIcon = wrap(HugeZipIcon);

/**
 * The Klise mark: one frame of a negative strip, sprocket holes above and
 * below, the shot in the middle. A single even-odd path, so the cutouts show
 * whatever sits behind it in either mode.
 */
export function KliseMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3.63 5.25h1.75v1.5H3.63zM7.38 5.25h1.75v1.5H7.38zM11.13 5.25h1.75v1.5h-1.75zM14.88 5.25h1.75v1.5h-1.75zM18.63 5.25h1.75v1.5h-1.75zM3.63 17.25h1.75v1.5H3.63zM7.38 17.25h1.75v1.5H7.38zM11.13 17.25h1.75v1.5h-1.75zM14.88 17.25h1.75v1.5h-1.75zM18.63 17.25h1.75v1.5h-1.75zM5 8.5h14v7H5zM10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0z"
      />
    </svg>
  );
}

/** The mark with the Libre Caslon wordmark. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`}>
      <KliseMark className="wordmark__mark" size={24} />
      <span className="wordmark__text">Klise</span>
    </span>
  );
}
