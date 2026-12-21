export type Feature = {
  id: string;
  title: string;
  apple: string;
  summary: string;
};

/** What iPhone owners get on a Mac, and the DexBridge equivalent for Galaxy / Android owners. */
export const ecosystemMap: (Feature & { status: "available" | "not-supported" })[] = [
  {
    id: "mirror",
    title: "Screen Mirror",
    apple: "iPhone Mirroring",
    summary: "Your phone in a Mac window with sound, keyboard and trackpad control.",
    status: "available",
  },
  {
    id: "dex",
    title: "DeX Desktop",
    apple: "Continuity / Sidecar",
    summary: "Samsung DeX in a sharp, resizable Mac window, while your phone screen stays free.",
    status: "available",
  },
  {
    id: "drop",
    title: "Drop to Phone",
    apple: "AirDrop (Mac → iPhone)",
    summary: "Drag files onto the menu bar icon and they land in your phone's Downloads folder.",
    status: "available",
  },
  {
    id: "clipboard",
    title: "Clipboard Sync",
    apple: "Universal Clipboard",
    summary: "Copy on the Mac, paste on the phone, and the other way round.",
    status: "available",
  },
  {
    id: "autoconnect",
    title: "Wi-Fi Auto-Connect",
    apple: "Continuity handoff prompt",
    summary: "Your phone notices your Mac on the same Wi-Fi and offers to connect in one tap.",
    status: "available",
  },
  {
    id: "stealth",
    title: "Hide from Screen Share",
    apple: "—",
    summary: "Keep the DexBridge panel out of Teams and Zoom screen shares.",
    status: "available",
  },
  {
    id: "calls",
    title: "Calls & SMS on Mac",
    apple: "Continuity Calling / Messages",
    summary: "Not supported yet. DexBridge focuses on your screen, files and clipboard.",
    status: "not-supported",
  },
];

export const requirements = {
  mac: [
    "Apple Silicon Mac (M1 or newer)",
    "macOS 13 Ventura or later",
    "Homebrew (free) for the one-time setup",
  ],
  android: [
    "Android 10 or later (Samsung One UI 8 recommended)",
    "USB debugging turned on (the guide shows you how)",
    "Same Wi-Fi network as your Mac",
  ],
};

export type SetupStep = {
  id: string;
  title: string;
  text: string;
  commands?: string[];
  platform: "mac" | "phone" | "both";
};

export const setupSteps: SetupStep[] = [
  {
    id: "install-tools",
    platform: "mac",
    title: "Install the free helper tools",
    text: "DexBridge needs two free helpers to show your phone on your Mac. Open Terminal, paste these two lines and press Return.",
    commands: ["brew install scrcpy", "brew install --cask android-platform-tools"],
  },
  {
    id: "install-mac-app",
    platform: "mac",
    title: "Install DexBridge for Mac",
    text: "Unzip the download and drag DexBridge into Applications. The first time you open it, macOS may block it: go to System Settings → Privacy & Security and click “Open Anyway”.",
  },
  {
    id: "allow-network",
    platform: "mac",
    title: "Allow Local Network access",
    text: "When your Mac asks, click Allow so your phone can find it on your Wi-Fi.",
  },
  {
    id: "developer-options",
    platform: "phone",
    title: "Turn on Developer options",
    text: "Samsung Galaxy: Settings → About phone → Software information → tap “Build number” 7 times. Other Android phones: Settings → About phone → tap “Build number” 7 times.",
  },
  {
    id: "usb-debugging",
    platform: "phone",
    title: "Turn on USB debugging",
    text: "Go to Settings → Developer options and switch on “USB debugging”.",
  },
  {
    id: "authorize",
    platform: "both",
    title: "Pair your phone with your Mac",
    text: "Plug your phone into the Mac with a USB cable and keep it unlocked. Run the two lines below, then tap “Always allow from this computer” and Allow on your phone. After that you can unplug the cable.",
    commands: ["adb devices", "adb tcpip 5555"],
  },
  {
    id: "install-android-app",
    platform: "phone",
    title: "Install DexBridge on your phone",
    text: "Open the DexBridge download on your phone. If asked, allow your browser or My Files to install apps.",
  },
  {
    id: "permissions",
    platform: "phone",
    title: "Allow notifications and battery use",
    text: "Open DexBridge on your phone, allow notifications, then tap “Fix” next to Battery and choose Unrestricted. When all three checks turn green, you're done.",
  },
  {
    id: "connect",
    platform: "both",
    title: "Connect",
    text: "With both devices on the same Wi-Fi, your phone shows “Your Mac detected”. Tap DeX Mode or Screen Mirror and your phone appears on your Mac.",
  },
];

export const troubleshooting: { problem: string; fix: string }[] = [
  {
    problem: "My phone says “unauthorized” or never asks to allow my Mac",
    fix: "Unlock your phone and unplug and replug the cable. If no prompt appears, go to Developer options → Revoke USB debugging authorizations, plug in again and set the USB mode to File transfer.",
  },
  {
    problem: "My phone never finds my Mac",
    fix: "Make sure both are on the same Wi-Fi network and that DexBridge is allowed in System Settings → Privacy & Security → Local Network. Some guest or office networks block devices from seeing each other.",
  },
  {
    problem: "It stopped working after restarting my phone",
    fix: "Plug in your phone once and run the pairing step again. Android resets wireless access every time the phone restarts.",
  },
  {
    problem: "DeX freezes after a few minutes",
    fix: "Unlock your phone. Samsung pauses DeX while the phone is locked.",
  },
  {
    problem: "The phone window looks glitchy",
    fix: "Turn off “HW Decode” in the DexBridge menu bar panel.",
  },
];

export const faqs: { q: string; a: string }[] = [
  {
    q: "What is DexBridge?",
    a: "DexBridge is a free pair of apps, one for Mac and one for Android, that gives Samsung Galaxy and Android phones the Mac integration iPhones have: Wi-Fi auto-connect, Samsung DeX in a Mac window, screen mirroring, drag-and-drop file transfer and clipboard sync.",
  },
  {
    q: "Can I use Samsung DeX on a Mac?",
    a: "Yes. Samsung discontinued DeX for PC, but DexBridge opens DeX in a Mac window over your Wi-Fi, in a standard, sharp Retina or freely resizable size.",
  },
  {
    q: "Is DexBridge an alternative to iPhone Mirroring for Android?",
    a: "Yes. Screen Mirror shows your Android phone in a Mac window with sound, keyboard and trackpad control, and your phone offers to connect automatically when it sees your Mac.",
  },
  {
    q: "Does DexBridge work with non-Samsung Android phones?",
    a: "Yes, on Android 10 or later. Screen Mirror, file transfer and clipboard sync work on any phone. The full DeX desktop needs a Samsung Galaxy.",
  },
  {
    q: "Does DexBridge need the internet or an account?",
    a: "No. Everything happens on your own Wi-Fi network. There is no account to create and nothing goes through the cloud.",
  },
  {
    q: "Does DexBridge collect any data?",
    a: "No. Neither app contains analytics, crash reporting or tracking, and neither talks to any server. This website doesn't track you either.",
  },
  {
    q: "How do I transfer files from my Mac to my Samsung phone?",
    a: "Drag files onto the DexBridge icon in your Mac's menu bar. They appear in your phone's Downloads folder, checked to make sure they arrived complete.",
  },
  {
    q: "Which Macs are supported?",
    a: "Apple Silicon Macs (M1 and newer) running macOS 13 Ventura or later.",
  },
  {
    q: "Why does DexBridge need USB debugging?",
    a: "It's the Android setting that lets your Mac show and control your phone's screen. Only computers you approve can use it, and you can turn it off whenever you're not using DexBridge.",
  },
  {
    q: "What do I need to do after restarting my phone?",
    a: "Plug your phone into your Mac once and repeat the pairing step from the setup guide. Android resets wireless access on every restart.",
  },
  {
    q: "Can I hide DexBridge while sharing my screen in Teams or Zoom?",
    a: "Yes. “Hide from Screen Share” keeps the DexBridge panel out of most screen shares. The phone window itself stays visible, so share a single window during calls if you want to keep it private.",
  },
];

export const deepDiveStages = [
  {
    id: "discover",
    label: "01 · Sit down",
    title: "Your phone notices your Mac",
    body: "Open your laptop. As soon as both are on the same Wi-Fi, your phone spots your Mac and offers to connect.",
    readout: "● MacBook Pro found nearby",
  },
  {
    id: "handshake",
    label: "02 · Tap",
    title: "One tap to connect",
    body: "Choose DeX Desktop or Screen Mirror right from the notification. No cables, no codes, no account.",
    readout: "✓ Connected to MacBook Pro",
  },
  {
    id: "stream",
    label: "03 · Work",
    title: "Big screen, sharp text",
    body: "Your apps open in a crisp Mac window. Type with your keyboard, click with your trackpad and drag files across.",
    readout: "Galaxy S24 · DeX Desktop · Sharp",
  },
  {
    id: "teardown",
    label: "04 · Done",
    title: "Leaves nothing behind",
    body: "Close the window and your apps move straight back to your phone, right where you left them.",
    readout: "Apps back on your phone",
  },
] as const;
