// chunks — your 9 text chunks from the PDF.
// CohereEmbeddings — converts those text chunks into numerical vectors (embeddings).
// FaissStore.fromDocuments() — creates the FAISS vectorstore using those embeddings and documents.

import "dotenv/config";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { FaissStore } from "@langchain/community/vectorstores/faiss";
import { CohereEmbeddings } from "@langchain/cohere";

const docs = await new PDFLoader("./docs/company.pdf").load();
const chunks = await new RecursiveCharacterTextSplitter({
  chunkSize: 800,
  chunkOverlap: 100,
}).splitDocuments(docs);

const store = await FaissStore.fromDocuments(
  chunks,
  new CohereEmbeddings({ apiKey: process.env.COHERE_API_KEY, model: "embed-english-v3.0" })
);
await store.save("./vectorstore-docs");
console.log(`Indexed ${chunks.length} chunks`);