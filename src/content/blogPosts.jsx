import { Link } from "react-router-dom";
import TranscriptTool from "../components/TranscriptTool";

// Article bodies keyed by slug. Metadata (title, description, date, related
// tools) lives in src/data/routes.js → BLOG_POSTS.

export const BLOG_CONTENT = {
  "how-to-get-youtube-transcript": (
    <>
      <p>
        The quickest way to get the text of a YouTube video is to paste its link into the box below and click{" "}
        <strong>Get Transcript</strong>. The full transcript appears right here — copy it, or download it as a .txt
        file or as .srt subtitles.
      </p>

      <div className="my-4">
        <TranscriptTool headingLevel={3} id="blogYtUrl" />
      </div>

      <h2>Step by step</h2>
      <ol>
        <li>
          Open the video on YouTube and copy its link. On a phone tap <strong>Share → Copy link</strong>; on a
          computer copy the address bar.
        </li>
        <li>Paste the link into the box above. Normal links, youtu.be links, Shorts and live links all work.</li>
        <li>
          Click <strong>Get Transcript</strong>. If the video has captions in several languages, pick one from the
          list.
        </li>
        <li>
          Turn <strong>Timestamps</strong> off for clean paragraphs, then click <strong>Copy Transcript</strong>,{" "}
          <strong>Download .txt</strong> or <strong>Download .srt</strong>.
        </li>
      </ol>

      <h2>Getting the transcript on YouTube itself</h2>
      <p>
        On a computer, open the video, click <strong>…more</strong> under the title and choose{" "}
        <strong>Show transcript</strong>. The text opens beside the video, but copying it brings the timestamps along
        line by line, and there is no download option — which is why a transcript tool is faster for notes or
        articles.
      </p>

      <h2>Why some videos have no transcript</h2>
      <p>
        A transcript comes from the video&apos;s captions. If the creator turned captions off, the video is private or
        members-only, or YouTube has not generated automatic captions yet (common for very new videos and music),
        there is no transcript to show. Auto-generated captions can also contain spelling mistakes, so check names
        and numbers before you quote them.
      </p>

      <h2>What people use transcripts for</h2>
      <ul>
        <li>Study notes from lectures and tutorials.</li>
        <li>Quoting a talk or interview accurately.</li>
        <li>Turning a video into a blog post, summary or social post.</li>
        <li>Subtitles: the .srt file can be loaded into most video players and editors.</li>
      </ul>
      <p>
        Need to check how long the text is? Paste it into the <Link to="/word-counter">word counter</Link>. The full
        tool also lives on its own page: <Link to="/youtube-transcript-generator">YouTube Transcript Generator</Link>.
      </p>
    </>
  ),

  "how-to-calculate-percentage": (
    <>
      <p>
        A percentage is a number out of 100. &ldquo;25%&rdquo; means 25 out of every 100, or 0.25. Almost every
        percentage question is one of four types, and each has a simple formula.
      </p>

      <h2>1. What is X% of a number?</h2>
      <p>
        Multiply the number by the percentage and divide by 100: <strong>result = number × percent ÷ 100</strong>.
      </p>
      <p>Example: 15% of 80 = 80 × 15 ÷ 100 = 12.</p>

      <h2>2. What percent is A of B?</h2>
      <p>
        Divide the part by the whole and multiply by 100: <strong>percent = A ÷ B × 100</strong>.
      </p>
      <p>Example: you scored 42 out of 60. 42 ÷ 60 × 100 = 70%.</p>

      <h2>3. Percentage increase</h2>
      <p>
        <strong>increase % = (new − old) ÷ old × 100</strong>. Example: a price goes from 200 to 250. (250 − 200) ÷
        200 × 100 = 25% increase.
      </p>

      <h2>4. Percentage decrease</h2>
      <p>
        <strong>decrease % = (old − new) ÷ old × 100</strong>. Example: 80 kg to 72 kg is (80 − 72) ÷ 80 × 100 = 10%
        decrease.
      </p>

      <h2>Quick mental tricks</h2>
      <ul>
        <li>10% of a number: move the decimal point one place left (10% of 340 = 34).</li>
        <li>5% is half of 10%; 20% is double 10%.</li>
        <li>X% of Y equals Y% of X — 8% of 50 is the same as 50% of 8, which is 4.</li>
        <li>Adding 20% then removing 20% does not get you back to the start: 100 → 120 → 96.</li>
      </ul>

      <h2>Common mistakes</h2>
      <p>
        The most common error is dividing by the wrong number in increase and decrease questions. Always divide by
        the <em>original</em> value. Also, a change from 5% to 7% is an increase of 2 <em>percentage points</em>, but
        a 40% increase in relative terms.
      </p>

      <p>
        Skip the arithmetic with the free <Link to="/percentage-calculator">percentage calculator</Link>, which handles
        all four cases and shows the formula used.
      </p>
    </>
  ),

  "jpg-vs-png": (
    <>
      <p>
        JPG (also written JPEG) and PNG are the two most common image formats on the web. They are good at different
        things, and picking the wrong one either bloats your file size or ruins image quality.
      </p>

      <h2>The short answer</h2>
      <ul>
        <li>
          <strong>Use JPG for photos</strong> — landscapes, portraits, product shots. Files are much smaller.
        </li>
        <li>
          <strong>Use PNG for graphics</strong> — logos, icons, screenshots, text, and anything needing a transparent
          background.
        </li>
      </ul>

      <h2>Side-by-side comparison</h2>
      <table className="table table-bordered">
        <thead>
          <tr>
            <th></th>
            <th>JPG</th>
            <th>PNG</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Compression</td>
            <td>Lossy (discards some detail)</td>
            <td>Lossless (keeps every pixel)</td>
          </tr>
          <tr>
            <td>File size for photos</td>
            <td>Small</td>
            <td>Often 3–10× larger</td>
          </tr>
          <tr>
            <td>Transparency</td>
            <td>No</td>
            <td>Yes</td>
          </tr>
          <tr>
            <td>Sharp text and lines</td>
            <td>Can show blurry &ldquo;artifacts&rdquo;</td>
            <td>Stays crisp</td>
          </tr>
          <tr>
            <td>Re-saving many times</td>
            <td>Quality drops each time</td>
            <td>No quality loss</td>
          </tr>
        </tbody>
      </table>

      <h2>Why JPG files are smaller</h2>
      <p>
        JPG compression throws away detail the eye barely notices, especially in smooth color gradients. At quality
        settings around 80–90% the difference is hard to see, but the file can be a fraction of the size of a PNG.
      </p>

      <h2>Why PNG is better for screenshots and logos</h2>
      <p>
        Flat colors and hard edges are exactly where JPG compression struggles, producing smudges around text. PNG
        stores these perfectly and, for simple graphics, can even be smaller than a JPG.
      </p>

      <h2>Converting between them</h2>
      <p>
        Converting JPG to PNG will not restore detail that JPG already removed, but it does stop further loss when you
        edit the image again. Converting PNG to JPG is the quickest way to shrink a large photo — transparent areas
        are filled with a solid color.
      </p>
      <p>
        Try the <Link to="/jpg-to-png">JPG to PNG converter</Link> or the <Link to="/png-to-jpg">PNG to JPG converter</Link>
        , and use the <Link to="/image-compressor">image compressor</Link> if you need to hit a specific file size.
      </p>
    </>
  ),

  "how-to-reduce-pdf-file-size": (
    <>
      <p>
        Email services, job portals and government forms often cap uploads at 2 MB, 1 MB or even 100 KB. Here is how
        to bring a PDF under the limit, starting with the methods that save the most space.
      </p>

      <h2>1. Find out what is making the PDF large</h2>
      <p>
        In almost every case it is images: scanned pages, phone photos of documents or high-resolution pictures. Text
        and vector graphics take very little space. A 20-page text report might be 300 KB, while 20 scanned pages can
        be 30 MB.
      </p>

      <h2>2. Compress the PDF</h2>
      <p>
        A <Link to="/pdf-compressor">PDF compressor</Link> rewrites the file structure and removes unused data. It
        works in your browser, so the document stays private. Results vary: PDFs that are already optimized may only
        shrink slightly.
      </p>

      <h2>3. Shrink the images before making the PDF</h2>
      <p>
        If you are creating the PDF from photos or scans, the biggest win is to make the images smaller first:
      </p>
      <ol>
        <li>
          Resize each image so the long side is around 1600–2000 pixels with the{" "}
          <Link to="/image-resizer">image resizer</Link>. That is plenty for reading on screen or printing an A4 page.
        </li>
        <li>
          Compress them to JPG at 70–85% quality with the <Link to="/image-compressor">image compressor</Link>.
        </li>
        <li>
          Combine them into one document with the <Link to="/jpg-to-pdf">JPG to PDF converter</Link>.
        </li>
      </ol>

      <h2>4. Remove pages you do not need</h2>
      <p>Blank pages, cover sheets and duplicate scans all add size. Upload only the pages the form actually asks for.</p>

      <h2>5. Split very large documents</h2>
      <p>If a portal allows several uploads, splitting one large PDF into parts is often easier than over-compressing it.</p>

      <h2>How small can a PDF get?</h2>
      <p>
        A single scanned page saved as a reasonable-quality JPG inside a PDF is typically 150–400 KB. Getting under
        100 KB usually means lowering resolution or switching to grayscale. Always open the final file and check that
        the text is still readable before you submit it.
      </p>
    </>
  ),

  "how-to-compress-an-image": (
    <>
      <p>
        Compressing an image makes the file smaller so it uploads faster, fits form limits and loads quickly on
        websites. Done well, nobody can see the difference.
      </p>

      <h2>Step 1: Resize first</h2>
      <p>
        Phone photos are often 4000 pixels wide or more. If the image will be shown at 1200 pixels, the extra pixels
        are wasted bytes. Reducing the dimensions with the <Link to="/image-resizer">image resizer</Link> often cuts
        the file size by 70–90% on its own.
      </p>

      <h2>Step 2: Pick the right format</h2>
      <ul>
        <li>Photos → JPG or WebP.</li>
        <li>Logos, screenshots, transparent images → PNG.</li>
      </ul>
      <p>
        A photo saved as PNG can be many times larger than the same photo as JPG. Convert it with the{" "}
        <Link to="/png-to-jpg">PNG to JPG converter</Link>. See <Link to="/blog/jpg-vs-png">JPG vs PNG</Link> for more.
      </p>

      <h2>Step 3: Choose a quality level</h2>
      <p>
        For JPG and WebP, quality 75–85% is the sweet spot: large savings with little visible change. Below 60% you
        start to see blocky areas, especially in skies and skin.
      </p>

      <h2>Step 4: Compress to a target size</h2>
      <p>
        Many forms ask for an image under a fixed size, such as 100 KB or 50 KB. The{" "}
        <Link to="/image-compressor">image compressor</Link> lets you set a target and adjusts quality to reach it. If
        it cannot get small enough without looking bad, go back to step 1 and reduce the dimensions further.
      </p>

      <h2>Typical results</h2>
      <table className="table table-bordered">
        <thead>
          <tr>
            <th>Starting image</th>
            <th>Action</th>
            <th>Typical result</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>4 MB phone photo</td>
            <td>Resize to 1600px + JPG 80%</td>
            <td>200–400 KB</td>
          </tr>
          <tr>
            <td>Passport-style photo for a form</td>
            <td>Resize to 600px + compress</td>
            <td>Under 100 KB</td>
          </tr>
          <tr>
            <td>PNG screenshot</td>
            <td>Keep PNG, resize if large</td>
            <td>Often 30–60% smaller</td>
          </tr>
        </tbody>
      </table>
      <p>These are typical ranges, not guarantees — results depend on the content of the image.</p>
    </>
  ),

  "how-to-remove-image-background": (
    <>
      <p>
        Removing a background leaves only the subject — a person, product or logo — on a transparent canvas. It is
        used for online store listings, profile photos, presentations and design work.
      </p>

      <h2>The quick way</h2>
      <ol>
        <li>
          Open the <Link to="/background-remover">background remover</Link>.
        </li>
        <li>Upload a JPG, PNG or WebP image.</li>
        <li>
          Click <strong>Remove Background</strong> and wait a few seconds (the AI model downloads on first use).
        </li>
        <li>Download the result as a PNG — PNG is the format that keeps transparency.</li>
      </ol>

      <h2>Tips for a clean result</h2>
      <ul>
        <li>
          <strong>Contrast helps.</strong> A subject that stands out from the background is separated more accurately
          than a dark jacket against a dark wall.
        </li>
        <li>
          <strong>Keep the subject large.</strong> Crop or zoom so the subject fills most of the frame.
        </li>
        <li>
          <strong>Good light, sharp focus.</strong> Blurry edges become fuzzy cut-outs.
        </li>
        <li>
          <strong>Hair and fur are the hardest part.</strong> Expect small imperfections around fine strands.
        </li>
      </ul>

      <h2>Do not save the result as JPG</h2>
      <p>
        JPG cannot store transparency, so transparent areas become a solid color. If you need a white background
        instead, that is fine — the <Link to="/png-to-jpg">PNG to JPG converter</Link> lets you choose the fill color.
      </p>

      <h2>Resizing for marketplaces</h2>
      <p>
        Many marketplaces want square product images, for example 1000×1000 pixels. After removing the background,
        use the <Link to="/image-resizer">image resizer</Link> to match their size rules.
      </p>
    </>
  ),

  "what-is-bmi": (
    <>
      <p>
        BMI, or Body Mass Index, is a number calculated from your height and weight. Doctors and public-health bodies
        use it as a quick screening tool for weight categories in adults.
      </p>

      <h2>The BMI formula</h2>
      <p>
        <strong>BMI = weight (kg) ÷ height (m)²</strong>
      </p>
      <p>
        Example: 70 kg and 1.75 m tall → 70 ÷ (1.75 × 1.75) = 70 ÷ 3.0625 = <strong>22.9</strong>.
      </p>
      <p>In pounds and inches the formula is BMI = 703 × weight (lb) ÷ height (in)².</p>

      <h2>Adult BMI categories</h2>
      <table className="table table-bordered">
        <thead>
          <tr>
            <th>BMI</th>
            <th>Category</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Below 18.5</td>
            <td>Underweight</td>
          </tr>
          <tr>
            <td>18.5 – 24.9</td>
            <td>Healthy weight</td>
          </tr>
          <tr>
            <td>25.0 – 29.9</td>
            <td>Overweight</td>
          </tr>
          <tr>
            <td>30.0 and above</td>
            <td>Obesity</td>
          </tr>
        </tbody>
      </table>
      <p>
        These are the standard World Health Organization cut-offs for adults. Some countries, particularly in South
        and East Asia, use lower cut-offs because health risks can rise at a lower BMI.
      </p>

      <h2>What BMI does not tell you</h2>
      <ul>
        <li>It cannot tell muscle from fat, so athletes can be classed as &ldquo;overweight&rdquo;.</li>
        <li>It does not show where fat is stored; waist size adds useful information.</li>
        <li>It is not designed for children, teenagers or pregnant women, who need different charts.</li>
      </ul>
      <p>
        BMI is a starting point for a conversation with a health professional, not a diagnosis. Calculate yours with
        the <Link to="/bmi-calculator">BMI calculator</Link>.
      </p>
    </>
  ),
};
