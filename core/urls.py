from django.urls import path

from . import views, webhook_views

urlpatterns = [
    path('me/', views.me_view),
    path('sync-user/', views.sync_user_profile),

    path('get-jds/', views.get_all_jds_view),
    path('upload-jd/', views.upload_jd_view),
    path('edit-jd/<int:jd_id>/', views.edit_jd_view),
    path('delete-jd/<int:jd_id>/', views.delete_jd_view),

    path('upload-resume/', views.upload_resume_view),
    path('get-my-applications/', views.get_my_applications),
    path('revoke-application/<int:candidate_id>/', views.revoke_application_view),

    path('get-candidates/', views.get_candidates),
    path('candidate-resume/<int:candidate_id>/', views.candidate_resume_view),
    path('update-candidate-status/', views.update_candidate_status),
    path('retry-evaluation/<int:candidate_id>/', views.retry_evaluation_view),
    path('delete-candidate/<int:candidate_id>/', views.delete_candidate_view),

    path('interviews/schedule/', views.schedule_interview_view),
    path('interviews/<uuid:token>/', views.interview_view),
    path('interviews/<uuid:token>/start/', views.start_interview_view),
    path('interviews/<uuid:token>/finish/', views.finish_interview_view),

    path('clerk-webhook/', webhook_views.clerk_webhook_view),
    path('beyond-presence-webhook/', webhook_views.beyond_presence_webhook_view),
]
