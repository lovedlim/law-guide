import type { Metadata } from "next";
import { IBM_Plex_Sans_KR, Nanum_Gothic_Coding, Noto_Serif_KR } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const sans = IBM_Plex_Sans_KR({
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
  preload: false,
  display: "swap",
});

const serif = Noto_Serif_KR({
  variable: "--font-serif",
  weight: ["600", "700", "900"],
  preload: false,
  display: "swap",
});

// 한글이 영문 두 칸 너비라 별표의 표(┌─┐)가 줄이 맞는다.
const mono = Nanum_Gothic_Coding({
  variable: "--font-mono",
  weight: ["400"],
  preload: false,
  display: "swap",
});

export const metadata: Metadata = {
  title: "법령 길잡이",
  description:
    "겪고 있는 일을 적으면 관련 조문을 원문으로 찾아 주고, AI 답변의 법 조항 인용을 원문과 대조합니다. 법제처 국가법령정보센터 MCP 기반.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${sans.variable} ${serif.variable} ${mono.variable}`}>
      <body>
        <SiteHeader />
        {children}
        <footer className="site-footer">
          법령 데이터: 법제처 국가법령정보센터 (law.go.kr) · OPEN LAW MCP
          <br />
          법령 원문을 보여 주는 서비스이며 법률 자문이 아닙니다. 구체적인 사건은 전문가와 상담하세요.
        </footer>
      </body>
    </html>
  );
}
