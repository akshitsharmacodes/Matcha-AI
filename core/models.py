from django.db import models
from django.db.models.signals import post_delete
from django.dispatch import receiver

class UserProfile(models.Model):
    clerk_id = models.CharField(max_length=255, unique=True)
    # Only ever written from a source Clerk has verified (token claim or signed webhook). Never used to decide ownership.
    email = models.EmailField(blank=True, default='')
    role = models.CharField(max_length=50, choices=[('candidate', 'Candidate'), ('hr', 'HR')])
    is_hr_approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    is_authenticated = True  # lets DRF's IsAuthenticated work with this as request.user

    def __str__(self):
        return f"{self.email or self.clerk_id} ({self.role})"


class JobDescription(models.Model):
    title = models.CharField(max_length=255)
    raw_text = models.TextField(help_text="Full text extracted from the JD PDF")
    status = models.CharField(max_length=50, default="Active")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.title} (ID: {self.id})"


class Candidate(models.Model):
    # Link to the Job Description
    job_description = models.ForeignKey('JobDescription', on_delete=models.CASCADE)
    
    # The signed-in account that applied. This, not the email, decides who can see or withdraw it.
    applicant = models.ForeignKey(UserProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name='applications')

    # Candidate details
    candidate_name = models.CharField(max_length=255)
    email = models.EmailField()
    
    # Storage
    resume_file = models.FileField(upload_to='resumes/')
    resume_text = models.TextField()
    
    # Kanban Status
    status = models.CharField(max_length=50, default='Applied')
    
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.candidate_name} ({self.email})"


@receiver(post_delete, sender=Candidate)
def delete_resume_file(instance, **kwargs):
    instance.resume_file.delete(save=False)  # Django keeps files when a row goes


class EvaluationReport(models.Model):
    candidate = models.OneToOneField(
        Candidate, 
        on_delete=models.CASCADE, 
        related_name='evaluation_report'
    )
    screening_summary = models.TextField(blank=True, null=True)
    skill_match_score = models.IntegerField(default=0)
    skill_gap_analysis = models.JSONField(default=dict, blank=True, null=True)
    interview_questions = models.JSONField(default=list, blank=True, null=True)
    final_feedback = models.TextField(blank=True, null=True)
    final_rank_score = models.FloatField(default=0.0)
    generated_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Report for {self.candidate.candidate_name}"

import uuid

class InterviewSession(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name='interview_sessions')
    session_token = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    status = models.CharField(max_length=50, default='Pending', choices=[
        ('Pending', 'Pending'),
        ('In_Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Failed', 'Failed')
    ])
    transcript = models.TextField(blank=True, null=True)
    interview_score = models.IntegerField(blank=True, null=True)
    started_at = models.DateTimeField(blank=True, null=True)
    conversation_id = models.CharField(max_length=100, blank=True, null=True, unique=True)  # Beyond Presence call
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Interview for {self.candidate.candidate_name} ({self.status})"
