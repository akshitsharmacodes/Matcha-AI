from django.db import migrations, models
import django.db.models.deletion


def link_applications_to_accounts(apps, schema_editor):
    """Applications used to be matched to accounts by email on every request. Do it once, here."""
    Candidate = apps.get_model('core', 'Candidate')
    UserProfile = apps.get_model('core', 'UserProfile')
    for profile in UserProfile.objects.exclude(email=''):
        Candidate.objects.filter(applicant=None, email__iexact=profile.email).update(applicant=profile)


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0006_interviewsession'),
    ]

    operations = [
        migrations.AlterField(
            model_name='userprofile',
            name='email',
            field=models.EmailField(blank=True, default='', max_length=254),
        ),
        migrations.AddField(
            model_name='candidate',
            name='applicant',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='applications', to='core.userprofile'),
        ),
        migrations.AddField(
            model_name='interviewsession',
            name='started_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='interviewsession',
            name='conversation_id',
            field=models.CharField(blank=True, max_length=100, null=True, unique=True),
        ),
        migrations.RunPython(link_applications_to_accounts, migrations.RunPython.noop),
    ]
