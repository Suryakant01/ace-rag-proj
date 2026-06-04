import os
import shutil
from dotenv import load_dotenv

from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_chroma import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_core.prompts import ChatPromptTemplate

load_dotenv()

# Configuration
CHROMA_PATH = "chroma_db"
TEMP_PDF_PATH = "temp.pdf"

# Local embedding model
embedding = HuggingFaceEmbeddings(
    model_name="BAAI/bge-small-en-v1.5"
)


def process_pdf(file_bytes: bytes):
    try:
        print("Starting PDF processing...")

        with open(TEMP_PDF_PATH, "wb") as f:
            f.write(file_bytes)

        print("PDF saved")

        loader = PyPDFLoader(TEMP_PDF_PATH)
        documents = loader.load()

        print(f"Loaded {len(documents)} pages")

        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200
        )

        chunks = text_splitter.split_documents(documents)

        print(f"Created {len(chunks)} chunks")

        if os.path.exists(CHROMA_PATH):
            try:
                shutil.rmtree(CHROMA_PATH)
            except PermissionError:
                print("Database locked. Skipping cleanup")

        print("Creating embeddings...")

        Chroma.from_documents(
            documents=chunks,
            embedding=embedding,
            persist_directory=CHROMA_PATH
        )

        print("Embeddings created successfully")

    except Exception:
        import traceback
        traceback.print_exc()
        raise

    finally:
        if os.path.exists(TEMP_PDF_PATH):
            os.remove(TEMP_PDF_PATH)


def ask_question(question: str):
    try:
        db = Chroma(
            persist_directory=CHROMA_PATH,
            embedding_function=embedding
        )

        retriever = db.as_retriever(
            search_kwargs={"k": 3}
        )

        llm = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            temperature=0,
            google_api_key=os.getenv("GOOGLE_API_KEY")
        )

        docs = retriever.invoke(question)

        context = "\n\n".join(
            [doc.page_content for doc in docs]
        )

        prompt = ChatPromptTemplate.from_messages([
            (
                "system",
                """
You are a question-answering assistant.

Use only the provided context.

If the answer does not exist in the context,
reply with: I don't know.

Context:
{context}
"""
            ),
            ("human", "{question}")
        ])

        chain = prompt | llm

        response = chain.invoke({
            "context": context,
            "question": question
        })

        sources = [
            doc.metadata.get("page", "Unknown")
            for doc in docs
        ]

        return {
            "answer": response.content,
            "sources": list(set(sources))
        }

    except Exception:
        import traceback
        traceback.print_exc()
        raise