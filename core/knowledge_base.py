"""Stores each job description as vectors in Pinecone, so a resume is compared with its most relevant parts."""
import os
from typing import Any, List, TypedDict

from langchain_pinecone import PineconeEmbeddings, PineconeVectorStore
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langgraph.graph import END, START, StateGraph
from pinecone import Pinecone


def jd_namespace(jd_id):
    return f'jd_collection_{jd_id}'


def vector_store(namespace):
    """Reading and writing must share this: a different model or namespace finds nothing."""
    return PineconeVectorStore(
        index_name=os.environ.get('PINECONE_INDEX_NAME', 'matcha-index'),
        embedding=PineconeEmbeddings(model='llama-text-embed-v2'),
        namespace=namespace,
    )


def delete_namespace(namespace):
    index = Pinecone().Index(os.environ.get('PINECONE_INDEX_NAME', 'matcha-index'))
    if namespace in index.describe_index_stats().namespaces:
        index.delete(delete_all=True, namespace=namespace)


class IngestionState(TypedDict):
    raw_text: str
    collection_name: str
    chunks: List[Any]


def chunk_node(state):
    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200, separators=['\n\n', '\n', '•', '-', ' ', ''])
    return {'chunks': splitter.create_documents([state['raw_text']])}


def store_node(state):
    delete_namespace(state['collection_name'])  # an edited description replaces the old one
    vector_store(state['collection_name']).add_documents(state['chunks'])
    return {}


builder = StateGraph(IngestionState)
builder.add_node('chunker', chunk_node)
builder.add_node('store', store_node)
builder.add_edge(START, 'chunker')
builder.add_edge('chunker', 'store')
builder.add_edge('store', END)
jd_ingestion_pipeline = builder.compile()


def ingest_job_description(jd_id, raw_text):
    if os.environ.get('PINECONE_API_KEY'):  # without it, scoring reads the full description instead
        jd_ingestion_pipeline.invoke({'raw_text': raw_text, 'collection_name': jd_namespace(jd_id)})
