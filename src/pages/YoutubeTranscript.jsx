import { Link } from "react-router-dom";
import SEO from "../components/SEO";
import JsonLd from "../components/JsonLd";
import TranscriptTool from "../components/TranscriptTool";

// The transcript box itself (input, Get Transcript button, results) lives in
// src/components/TranscriptTool.jsx so blog guides can embed the same tool.
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "How do I get the transcript of a YouTube video?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Copy the video link from YouTube, paste it into the box and click Get Transcript. You can then copy the text or download it as a .txt file.",
      },
    },
    {
      "@type": "Question",
      name: "Does this work for every YouTube video?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "It works for videos that have captions on YouTube, either added by the creator or generated automatically. Videos without captions, private videos and some age-restricted videos have no transcript available.",
      },
    },
    {
      "@type": "Question",
      name: "Can I get the transcript with timestamps?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. Turn timestamps on to see when each line is spoken, or off to get clean paragraph text for notes, blog posts or summaries.",
      },
    },
    {
      "@type": "Question",
      name: "Does it work with YouTube Shorts and youtu.be links?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. Standard watch links, youtu.be short links, Shorts, live and embed links are all supported.",
      },
    },
  ],
};


function YoutubeTranscript() {
  return (
    <main className="compressor-page">
      <SEO path="/youtube-transcript-generator" />
      <JsonLd data={faqSchema} />

      <div className="container py-5">
        <header className="text-center mb-5">
          <div className="hero-badge mb-3">🎬 Video Tool</div>
          <h1 className="fw-bold">YouTube Transcript Generator</h1>
          <p className="text-muted mx-auto" style={{ maxWidth: 700 }}>
            Paste a YouTube link to get the full video transcript. Copy it or download it as text or subtitles — with
            or without timestamps. Free, no sign-up.
          </p>
        </header>

        <TranscriptTool />

        <article className="tool-information mx-auto mt-5">
          <h2>Get the transcript of any YouTube video</h2>
          <p>
            Toolora&apos;s YouTube transcript generator turns a video&apos;s captions into text you can read, search,
            copy and save. It is useful for taking study notes, quoting a talk accurately, turning a video into a blog
            post, or checking what was said without rewatching.
          </p>
          <p>
            The transcript comes from the captions YouTube already has for the video — either written by the creator
            or generated automatically by YouTube. Auto-generated captions can contain spelling mistakes and have no
            punctuation in some languages.
          </p>

          <h2 className="mt-4">How to use the YouTube transcript extractor</h2>
          <ol>
            <li>Open the video on YouTube and copy its link (Share → Copy link).</li>
            <li>Paste the link above and click <strong>Get Transcript</strong>.</li>
            <li>Turn timestamps on or off and choose a language if the video has several.</li>
            <li>
              Click <strong>Copy Transcript</strong>, <strong>Download .txt</strong>, or <strong>Download .srt</strong> for a subtitle file.
            </li>
          </ol>
          <p>
            Want to check the length of a transcript? Paste it into the <Link to="/word-counter">word counter</Link>.
          </p>

          <h2 className="mt-4">FAQ</h2>
          {faqSchema.mainEntity.map((q) => (
            <div key={q.name}>
              <h3 className="h5 mt-3">{q.name}</h3>
              <p>{q.acceptedAnswer.text}</p>
            </div>
          ))}
        </article>
      </div>
    </main>
  );
}

export default YoutubeTranscript;
