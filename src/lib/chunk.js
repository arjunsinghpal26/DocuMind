import { Document } from '@langchain/core/documents';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { CHUNK_SIZE, CHUNK_OVERLAP } from '../config.js';

/**
 * Split the pages of a PDF into LangChain Documents.
 * Each page is split on its own, so every citation has one page number.
 *
 * metadata.start and metadata.end are positions in the page text. LangChain does not
 * give us these, and the PDF viewer needs them to highlight the exact passage.
 */
export async function splitPages(pages, { size = CHUNK_SIZE, overlap = CHUNK_OVERLAP } = {}) {
  const splitter = new RecursiveCharacterTextSplitter({ chunkSize: size, chunkOverlap: overlap });
  const documents = [];
  for (const [index, text] of pages.entries()) {
    let from = 0;
    for (const piece of await splitter.splitText(text)) {
      const start = Math.max(text.indexOf(piece, from), 0);
      from = start + 1; // the next chunk always starts later
      documents.push(
        new Document({
          pageContent: piece.replace(/\s+/g, ' ').trim(),
          metadata: { page: index + 1, start, end: start + piece.length },
        }),
      );
    }
  }
  return documents.filter((doc) => doc.pageContent);
}
