# Markdown Content Format — NoteStack Style Guide

> **Purpose**: This rule defines the canonical Markdown format the AI **must** follow when creating or editing any Markdown content within the NoteStack project — including notes, documentation, README files, changelogs, and test fixtures.

---

## General Principles

1. **Use the full spectrum of Markdown features** — never produce flat, monotone documents.
2. **Separate major sections with horizontal rules** (`---`).
3. **Include a Table of Contents** for any document with 4+ sections.
4. **Prefer GitHub-Flavored Markdown (GFM)** syntax for maximum compatibility with NoteStack's renderer.

---

## Required Elements & Syntax Reference

### Typography & Text Formatting

Use rich inline styles to convey emphasis, semantics, and visual hierarchy:

* **Bold Text**: `**text**` or `__text__`
* *Italic Text*: `*text*` or `_text_`
* ***Bold & Italic***: `***text***`
* ~~Strikethrough~~: `~~text~~`
* ==Highlighted Text==: `==text==` *(when parser supports it)*
* `Inline Code`: `` `code` ``
* Subscript & Superscript: `H~2~O`, `E = mc^2^`, or HTML `<sub>` / `<sup>`
* Keyboard Input: `<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd>`

### Headings

Use all six heading levels appropriately. Every document should have exactly **one `# H1`** as the title, followed by `##` for major sections, `###` for subsections, and so on.

```markdown
# Heading level 1
## Heading level 2
### Heading level 3
#### Heading level 4
##### Heading level 5
###### Heading level 6
```

### Blockquotes & Callouts

#### Standard Blockquote
```markdown
> "Design is not just what it looks like and feels like. Design is how it works."
> 
> — *Steve Jobs*
```

#### Nested Blockquote
```markdown
> Multi-level blockquotes can structure conversations or context.
>> This is a nested blockquote inside the primary blockquote.
>>> Deeply nested blockquote layer.
```

#### GitHub-Style Callouts / Alerts
Use these to draw attention to specific types of information:

```markdown
> [!NOTE]
> Highlights useful information users should know.

> [!TIP]
> Offers helpful advice or shortcuts.

> [!IMPORTANT]
> Crucial information needed for a user to accomplish a goal.

> [!WARNING]
> Critical content demanding immediate user attention to prevent errors.

> [!CAUTION]
> Advises about potential negative consequences of an action.
```

### Lists

#### Unordered List
```markdown
* Item 1
* Item 2
  * Subitem 2.1
  * Subitem 2.2
    * Deep Subitem 2.2.1
* Item 3
```

#### Ordered List
```markdown
1. First step
2. Second step
   1. Sub-step A
   2. Sub-step B
3. Third step
```

#### Task List (Checklist)
```markdown
- [x] Completed task
- [ ] Pending task
```

### Code Blocks & Syntax Highlighting

Always specify the language identifier for fenced code blocks:

````markdown
```typescript
interface User {
  id: number;
  name: string;
  role: 'admin' | 'user';
}
```

```python
def calculate_fibonacci(n: int) -> list[int]:
    """Generates Fibonacci sequence up to n elements."""
    sequence = [0, 1]
    while len(sequence) < n:
        sequence.append(sequence[-1] + sequence[-2])
    return sequence[:n]
```

```css
.markdown-body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  line-height: 1.6;
  color: var(--text-color, #24292e);
}
```
````

### Tables

Use column alignment syntax (`:---`, `:---:`, `---:`) to control text alignment:

```markdown
| Feature            | Status        | Priority | Description                    |
| :---               | :---:         | :---:    | ---:                           |
| Syntax Highlighting| ✅ Ready      | High     | Highlighting for 50+ languages |
| Math Expressions   | ⏳ In Progress| Medium   | LaTeX inline & block formulas  |
| Dark Mode          | ✅ Ready      | High     | Theme sync with OS settings    |
| Custom Icons       | ❌ Planned    | Low      | Feather / Lucide icon sets     |
```

Use status emojis (✅ ⏳ ❌) to make tables scannable at a glance.

### Mathematical Equations (LaTeX)

#### Inline Math
```markdown
Euler's identity $e^{i\pi} + 1 = 0$ is considered one of the most elegant equations.
```

#### Block Math
```markdown
$$f(x) = \frac{1}{\sigma \sqrt{2\pi}} e^{-\frac{1}{2}\left(\frac{x-\mu}{\sigma}\right)^2}$$

$$\lim_{n \to \infty} \left(1 + \frac{1}{n}\right)^n = e$$
```

### Diagrams & Graphs (Mermaid)

Include Mermaid diagrams for flowcharts, sequences, architecture, and data breakdowns:

````markdown
```mermaid
graph TD
    A[Start Request] --> B{Is Authenticated?}
    B -- Yes --> C[Process Request]
    B -- No --> D[Redirect to Login]
    C --> E[Render Response]
    D --> E
```

```mermaid
sequenceDiagram
    autonumber
    User->>Client: Click "Submit"
    Client->>API Server: POST /api/v1/data
    API Server->>Database: Save Record
    Database-->>API Server: Success (201)
    API Server-->>Client: JSON Response
    Client-->>User: Display Toast Notification
```

```mermaid
pie title Project Tech Stack Distribution
    "TypeScript" : 45
    "React / UI" : 25
    "CSS / Tailwind" : 15
    "Documentation" : 15
```
````

### Links & Media

```markdown
* Standard Hyperlink: [Visit NoteStack Website](https://notestack.app)
* Auto-linked URL: https://github.com
* Reference Link: [Markdown Guide][markdown-ref]
* Image:
  ![Alt text](https://example.com/image.png)

[markdown-ref]: https://www.markdownguide.org
```

### Interactive & HTML Elements

Use collapsible sections for lengthy or optional content:

```markdown
<details>
<summary><b>Click to expand</b></summary>
<p>Hidden content here. Great for FAQs and accordions.</p>
</details>
```

Use centered text with:

```markdown
<div align="center">
  <sub>Centered caption or attribution text.</sub>
</div>
```

### Footnotes

```markdown
Here is a statement requiring citation.[^1]

[^1]: This is the footnote explanation at the bottom of the document.
```

---

## Checklist — Before Finalizing Any Markdown Content

- [ ] Document has a single `# H1` title
- [ ] Table of Contents present (if 4+ sections)
- [ ] Sections separated by `---` horizontal rules
- [ ] Code blocks have language identifiers
- [ ] Tables use alignment syntax and status emojis where applicable
- [ ] Callouts / Alerts used for important info (NOTE, TIP, WARNING, etc.)
- [ ] Links are descriptive (no naked "click here")
- [ ] Images have meaningful alt text
- [ ] Footnotes used for citations and references
- [ ] Mermaid diagrams used for visual explanations where helpful
