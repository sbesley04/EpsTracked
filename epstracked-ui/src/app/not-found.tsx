import Link from "next/link";
import PageHeader from "@/components/PageHeader";

export default function NotFound() {
  return (
    <PageHeader title="Nothing at this address">
      The link may be incomplete, or the event, thread or entity is not in the dataset. Try searching{" "}
      <Link href="/events" className="link">
        all events
      </Link>{" "}
      instead.
    </PageHeader>
  );
}
