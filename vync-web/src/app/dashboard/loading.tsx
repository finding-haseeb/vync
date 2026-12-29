import { Spinner } from "@/components/global/loader/spinner";

// Shown as soon as a link is clicked, while the page loads its data
const Loading = () => (
  <div className="flex h-screen w-full items-center justify-center">
    <Spinner />
  </div>
);

export default Loading;
