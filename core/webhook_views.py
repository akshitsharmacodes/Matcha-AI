from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import UserProfile
from .tasks import collect_interviews_soon, run_in_background, send_welcome_email_task


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def clerk_webhook_view(request):
    """Keeps each account's verified email up to date and welcomes new users."""
    from svix.webhooks import Webhook, WebhookVerificationError  # slow to import, rarely needed

    if not settings.CLERK_WEBHOOK_SECRET:
        return Response({'error': 'Webhook secret not configured'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    try:
        event = Webhook(settings.CLERK_WEBHOOK_SECRET).verify(request.body, dict(request.headers))
    except WebhookVerificationError:
        return Response({'error': 'Invalid signature'}, status=status.HTTP_400_BAD_REQUEST)

    if event['type'] in ('user.created', 'user.updated'):
        user = event['data']
        email = next((
            address['email_address'] for address in user.get('email_addresses', [])
            if address['id'] == user.get('primary_email_address_id')
            and (address.get('verification') or {}).get('status') == 'verified'
        ), None)
        if email:
            UserProfile.objects.update_or_create(
                clerk_id=user['id'], defaults={'email': email}, create_defaults={'email': email, 'role': 'candidate'},
            )
            if event['type'] == 'user.created':
                run_in_background(send_welcome_email_task, email, user.get('first_name') or 'there')
    return Response({'message': 'Webhook received'})


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def beyond_presence_webhook_view(request):
    """A hint that a call ended. The body is unsigned, so the transcript is fetched from their API instead."""
    if request.data.get('event_type') == 'call_ended':
        collect_interviews_soon()
    return Response({'message': 'Webhook received'})
