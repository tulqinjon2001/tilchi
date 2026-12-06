import type { ReactNode } from "react";
import { RootDocument } from "@/components/root-document";
import { siteMetadata, siteViewport } from "../site-metadata";
import "../globals.css";

export const metadata = siteMetadata;
export const viewport = siteViewport;

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <RootDocument>
      <main className="mx-auto max-w-sm p-6">{children}</main>
    </RootDocument>
  );
}
