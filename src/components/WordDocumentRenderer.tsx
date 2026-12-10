import React from 'react';
import type { WordDocumentDto, WordRunDto } from '../utils/craftViewers';

interface WordDocumentRendererProps {
  doc: WordDocumentDto;
}

const renderRuns = (runs: WordRunDto[]) =>
  runs.map((r, i) => {
    const style: React.CSSProperties = {};
    if (r.bold) style.fontWeight = 700;
    if (r.italic) style.fontStyle = 'italic';
    if (r.underline && r.strike) style.textDecoration = 'underline line-through';
    else if (r.underline) style.textDecoration = 'underline';
    else if (r.strike) style.textDecoration = 'line-through';
    if (r.color) style.color = r.color;
    if (r.fontSize) style.fontSize = `${r.fontSize}pt`;

    if (r.code) {
      return (
        <code
          key={i}
          style={{
            ...style,
            fontFamily: 'monospace',
            background: 'rgba(148, 163, 184, 0.16)',
            padding: '1px 5px',
            borderRadius: 4,
          }}
        >
          {r.text}
        </code>
      );
    }
    return (
      <span key={i} style={style}>
        {r.text}
      </span>
    );
  });

export const WordDocumentRenderer: React.FC<WordDocumentRendererProps> = ({ doc }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {doc.blocks.map((block, idx) => {
        if (block.kind === 'table') {
          return (
            <div key={idx} style={{ overflowX: 'auto', margin: '8px 0' }}>
              <table
                style={{
                  borderCollapse: 'collapse',
                  width: '100%',
                  border: '1px solid var(--border)',
                  fontSize: 13.5,
                }}
              >
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      style={{
                        background: rIdx === 0 ? 'rgba(148, 163, 184, 0.08)' : 'transparent',
                      }}
                    >
                      {row.map((cellRuns, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            border: '1px solid var(--border)',
                            padding: '6px 10px',
                            verticalAlign: 'top',
                            fontWeight: rIdx === 0 ? 600 : 400,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {renderRuns(cellRuns)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        const align =
          block.align === 'center' || block.align === 'right' || block.align === 'justify'
            ? block.align
            : 'left';

        const headingFontSizes: Record<number, number> = {
          1: 24,
          2: 20,
          3: 17,
          4: 15,
          5: 14,
          6: 13,
        };

        const isHeading = block.headingLevel !== null;
        const isEmpty = block.runs.length === 0 && block.images.length === 0;

        if (isEmpty) {
          return <div key={idx} style={{ height: 8 }} />;
        }

        return (
          <div
            key={idx}
            style={{
              textAlign: align,
              paddingLeft: block.isList ? `${(block.listLevel + 1) * 20}px` : undefined,
              fontSize: isHeading && block.headingLevel ? headingFontSizes[block.headingLevel] : 14.5,
              fontWeight: isHeading ? 700 : 400,
              marginTop: isHeading ? 10 : 0,
              lineHeight: 1.65,
              color: 'var(--text-primary)',
            }}
          >
            {block.isList && <span style={{ marginRight: 8, color: 'var(--text-muted)' }}>•</span>}
            {renderRuns(block.runs)}
            {block.images.map((img, imgIdx) => (
              <div key={imgIdx} style={{ marginTop: 8 }}>
                <img
                  src={img.src}
                  alt="Embedded document image"
                  style={{
                    maxWidth: '100%',
                    width: img.widthPt > 0 ? `${img.widthPt}pt` : undefined,
                    height: img.heightPt > 0 ? `${img.heightPt}pt` : 'auto',
                    borderRadius: 6,
                    border: '1px solid var(--border)',
                  }}
                />
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
};
