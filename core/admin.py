from django.contrib import admin

from .models import Candidate, EvaluationReport, InterviewSession, JobDescription, UserProfile

admin.site.register(JobDescription)
admin.site.register(Candidate)
admin.site.register(InterviewSession)


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    """HR access is granted here: tick "is hr approved" for the accounts that asked for it."""

    list_display = ('__str__', 'email', 'role', 'is_hr_approved', 'created_at')
    list_editable = ('is_hr_approved',)
    list_filter = ('role', 'is_hr_approved')
    search_fields = ('email', 'clerk_id')


@admin.register(EvaluationReport)
class EvaluationReportAdmin(admin.ModelAdmin):
    list_display = ('candidate', 'get_candidate_status', 'skill_match_score', 'generated_at')
    search_fields = ('candidate__candidate_name', 'candidate__email')

    @admin.display(description='Status')
    def get_candidate_status(self, obj):
        return obj.candidate.status
