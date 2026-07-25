from django.core.management.base import BaseCommand
from core.models import JobDescription
from core.knowledge_base import jd_ingestion_pipeline

class Command(BaseCommand):
    help = 'Seeds the database and Pinecone with 10 dummy Job Descriptions'

    def handle(self, *args, **kwargs):
        dummy_jds = [
            {
                "title": "Senior Frontend Engineer",
                "raw_text": "We are looking for a Senior Frontend Engineer with 5+ years of experience in React, TypeScript, and TailwindCSS. You will be responsible for building responsive, accessible, and highly performant user interfaces. Experience with Vite and state management libraries like Redux or Zustand is required."
            },
            {
                "title": "Backend Python Developer",
                "raw_text": "Join our core team as a Backend Developer. Required skills: Python, Django, PostgreSQL, and REST API development. You should have experience with ORM optimization, Docker, and AWS deployments. Knowledge of LangChain or AI integrations is a huge plus."
            },
            {
                "title": "Data Scientist",
                "raw_text": "Looking for a Data Scientist to build predictive models. Must have a strong background in Statistics, Python, Pandas, NumPy, and Scikit-learn. Experience with PyTorch or TensorFlow for deep learning applications is preferred. Master's degree in a quantitative field required."
            },
            {
                "title": "DevOps Engineer",
                "raw_text": "We need a DevOps Engineer to manage our cloud infrastructure. Experience with AWS (EC2, S3, RDS), Terraform, Kubernetes, and CI/CD pipelines (GitHub Actions, Jenkins). You will ensure 99.99% uptime and implement security best practices."
            },
            {
                "title": "Product Manager",
                "raw_text": "Seeking an experienced Product Manager to lead our AI-driven hiring platform. You will work closely with engineering and design teams. 3+ years of Agile product management experience required. Must have a strong track record of launching successful SaaS products."
            },
            {
                "title": "UX/UI Designer",
                "raw_text": "Creative UX/UI Designer needed to craft intuitive digital experiences. Must be proficient in Figma, Adobe Creative Suite, and wireframing. Experience in user research, A/B testing, and creating responsive web applications is essential. Please provide a portfolio."
            },
            {
                "title": "Full Stack Engineer",
                "raw_text": "Looking for a versatile Full Stack Engineer capable of handling both frontend and backend tasks. Required stack: React, Node.js, Express, and MongoDB. Experience with GraphQL and serverless architectures is a bonus."
            },
            {
                "title": "Machine Learning Engineer",
                "raw_text": "Join our AI research lab! You will deploy Large Language Models (LLMs) into production. Requirements: PyTorch, HuggingFace, LangChain, Vector Databases (Pinecone/Chroma), and experience fine-tuning models. Strong CS fundamentals needed."
            },
            {
                "title": "Cybersecurity Analyst",
                "raw_text": "We are hiring a Cybersecurity Analyst to protect our platform. Experience with penetration testing, SOC monitoring, and vulnerability assessments (OWASP Top 10). CISSP or CEH certification is highly preferred."
            },
            {
                "title": "Technical Recruiter",
                "raw_text": "Join our HR team to help source top engineering talent. You will use our internal AI tools (Matcha) to screen resumes and conduct initial interviews. 2+ years of technical recruiting experience required. Excellent communication skills essential."
            }
        ]

        self.stdout.write("Starting DB and Pinecone Seeding...")

        for jd in dummy_jds:
            self.stdout.write(f"\n[+] Seeding: {jd['title']}")
            
            # 1. Create DB Record
            record = JobDescription.objects.create(
                title=jd['title'], 
                raw_text=jd['raw_text'], 
                status="Active"
            )
            
            # 2. Push to Pinecone Vector DB
            collection_identifier = f"jd_collection_{record.id}"
            jd_ingestion_pipeline.invoke({
                "file_path": "",
                "collection_name": collection_identifier,
                "raw_text": jd['raw_text'],
                "chunks": [],
                "ingestion_status": ""
            })
            self.stdout.write(self.style.SUCCESS(f"✓ Successfully seeded and vectorized JD #{record.id}"))

        self.stdout.write(self.style.SUCCESS("\n🎉 All 10 Dummy JDs successfully added!"))
