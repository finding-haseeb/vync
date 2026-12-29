import { MAC_INSTALLER, WINDOWS_INSTALLER } from "@/lib/desktop-release";
import { Apple, Download, Monitor } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Install Vync",
  description: "Install the Vync desktop app to record your screen.",
};

const MAC_STEPS = [
  "Download the .dmg file and open it.",
  "Drag Vync into the Applications folder.",
  "Open Vync from Applications. macOS will block it the first time, because the app is not notarized by Apple yet.",
  "Go to System Settings, then Privacy & Security, scroll down and click Open Anyway.",
];

const WINDOWS_STEPS = [
  "Download the .exe file and open it.",
  "If SmartScreen appears, click More info, then Run anyway.",
  "Choose a folder and finish the installer.",
  "Open Vync from the Start Menu.",
];

const RECORD_STEPS = [
  "Sign in with the same account you use on this website.",
  "Choose the screen, microphone and quality.",
  "On a Mac, allow Vync under Privacy & Security, in Screen & System Audio Recording and in Microphone. Then quit and reopen Vync. After an update, remove Vync from that list and add it again.",
  "Press the red button to record and the square button to stop. Your video appears in your library.",
];

const Steps = ({ items }: { items: string[] }) => (
  <ol className="mt-6 flex flex-col gap-y-3 text-zinc-400">
    {items.map((step, index) => (
      <li key={step} className="flex gap-x-3">
        <span className="font-semibold text-purple-400">{index + 1}.</span>
        <span>{step}</span>
      </li>
    ))}
  </ol>
);

const card = "rounded-3xl border border-zinc-800 bg-zinc-900/50 p-8";

type InstallerCardProps = {
  href: string;
  name: string;
  requirement: string;
  icon: ReactNode;
  steps: string[];
};

// The whole card is the link, so clicking anywhere on it starts the download
const InstallerCard = ({
  href,
  name,
  requirement,
  icon,
  steps,
}: InstallerCardProps) => (
  <a
    href={href}
    aria-label={`Download Vync for ${name}`}
    className={`${card} group block transition-colors hover:border-purple-500 hover:bg-zinc-900 focus-visible:outline-2 focus-visible:outline-purple-500`}
  >
    <h2 className="flex items-center gap-3 text-2xl font-bold">
      {icon} {name}
    </h2>
    <p className="mt-1 text-zinc-500">{requirement}</p>
    <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-purple-600 px-6 py-3 font-medium text-white transition-colors group-hover:bg-purple-700">
      <Download className="h-5 w-5" />
      Download for {name}
    </span>
    <Steps items={steps} />
  </a>
);

const DownloadPage = () => {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-20 text-white">
      <h1 className="text-4xl font-bold tracking-tight lg:text-5xl">
        Install Vync
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-zinc-400">
        Recording happens in the desktop app. You can watch and share your
        videos here on the website.
      </p>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <InstallerCard
          href={MAC_INSTALLER}
          name="Mac"
          requirement="Apple silicon (M1 or newer)"
          icon={<Apple className="h-6 w-6" />}
          steps={MAC_STEPS}
        />
        <InstallerCard
          href={WINDOWS_INSTALLER}
          name="Windows"
          requirement="64-bit"
          icon={<Monitor className="h-6 w-6" />}
          steps={WINDOWS_STEPS}
        />
      </div>

      <section className={`${card} mt-6`}>
        <h2 className="text-2xl font-bold">Record your first video</h2>
        <Steps items={RECORD_STEPS} />
      </section>
    </main>
  );
};

export default DownloadPage;
