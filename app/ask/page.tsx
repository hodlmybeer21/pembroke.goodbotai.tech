import development from "@/data/development.json";
import archive from "@/data/archive-index.json";
import streets from "@/data/streets.json";
import { discussionIndex } from "@/lib/ask-local";
import AskChat from "./AskChat";

export default function AskPage() {
  // Only the street-level index crosses the client boundary.
  const records = discussionIndex(development, archive.months.flatMap(m => m.entries), streets.streets);
  return <AskChat records={records} />;
}
