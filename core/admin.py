from django.contrib import admin
from .models import JobDescription, Candidate, EvaluationReport, UserProfile, InterviewSession

# Register your models here so they show up in the Admin UI
admin.site.register(JobDescription)
admin.site.register(Candidate)
admin.site.register(UserProfile)
admin.site.register(InterviewSession)

@admin.register(EvaluationReport)
class EvaluationReportAdmin(admin.ModelAdmin):
    list_display = ('get_candidate_name', 'get_candidate_email', 'get_candidate_status', 'skill_match_score', 'generated_at')
    search_fields = ('candidate__candidate_name', 'candidate__email')
    readonly_fields = ('get_candidate_email', 'get_candidate_status')

    def get_candidate_name(self, obj):
        return obj.candidate.candidate_name
    get_candidate_name.short_description = 'Candidate Name'

    def get_candidate_email(self, obj):
        return obj.candidate.email
    get_candidate_email.short_description = 'Email'

    def get_candidate_status(self, obj):
        return obj.candidate.status
    get_candidate_status.short_description = 'Status'
