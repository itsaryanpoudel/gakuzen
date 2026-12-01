// The browser build of PDFKit (used only for the meeting room PDF, loaded on demand).
declare module 'pdfkit/js/pdfkit.standalone.js' {
  interface TextOptions {
    width?: number
    align?: 'left' | 'center' | 'right' | 'justify'
    continued?: boolean
    lineBreak?: boolean
    lineGap?: number
    paragraphGap?: number
  }
  interface PDFDoc {
    page: { width: number; height: number; margins: { top: number; bottom: number; left: number; right: number } }
    x: number
    y: number
    registerFont(name: string, data: ArrayBuffer | Uint8Array): PDFDoc
    font(name: string): PDFDoc
    fontSize(size: number): PDFDoc
    fillColor(color: string): PDFDoc
    strokeColor(color: string): PDFDoc
    lineWidth(w: number): PDFDoc
    text(text: string, opts?: TextOptions): PDFDoc
    text(text: string, x: number, y: number, opts?: TextOptions): PDFDoc
    moveDown(lines?: number): PDFDoc
    moveTo(x: number, y: number): PDFDoc
    lineTo(x: number, y: number): PDFDoc
    stroke(): PDFDoc
    addPage(): PDFDoc
    heightOfString(text: string, opts?: TextOptions): number
    bufferedPageRange(): { start: number; count: number }
    switchToPage(n: number): PDFDoc
    on(event: 'data', cb: (chunk: Uint8Array) => void): PDFDoc
    on(event: 'end', cb: () => void): PDFDoc
    end(): void
  }
  const PDFDocument: new (opts?: {
    size?: string
    margins?: { top: number; bottom: number; left: number; right: number }
    bufferPages?: boolean
    info?: Record<string, string>
    autoFirstPage?: boolean
  }) => PDFDoc
  export default PDFDocument
}
