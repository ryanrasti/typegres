import { Highlight, themes } from "prism-react-renderer";

export const SqlHighlight = ({ sql }: { sql: string }) => (
  <Highlight theme={themes.vsDark} code={sql.trim()} language="sql">
    {({ className, style, tokens, getLineProps, getTokenProps }) => (
      <pre className={className} style={{ ...style, background: "#172033" }}>
        {tokens.map((line, lineIndex) => (
          <div key={lineIndex} {...getLineProps({ line })}>
            {line.map((token, tokenIndex) => (
              <span key={tokenIndex} {...getTokenProps({ token })} />
            ))}
          </div>
        ))}
      </pre>
    )}
  </Highlight>
);
