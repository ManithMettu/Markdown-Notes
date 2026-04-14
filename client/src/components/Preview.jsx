import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import "./Preview.css";

function Preview({ content }) {
  return (
    <section className="preview-pane" aria-label="Markdown preview">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {content || "_Start typing markdown to preview your note._"}
      </ReactMarkdown>
    </section>
  );
}

export default Preview;
