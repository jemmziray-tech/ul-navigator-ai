import type { Metadata } from "next";
import { SemesterWorkspace } from "@/components/semester-workspace";
export const metadata: Metadata = { title: "My semester", description: "Your personal semester workspace: modules, study progress and deadlines in one place.", robots: { index: false, follow: false } };
export default function Page() { return <SemesterWorkspace />; }
