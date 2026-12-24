import jwt
from django.conf import settings
from rest_framework import authentication, exceptions

from core.models import UserProfile

# Keeps Clerk's signing keys in memory, so only the first request after a start fetches them.
jwks_client = jwt.PyJWKClient(settings.CLERK_JWKS_URL, lifespan=3600, timeout=5)


class ClerkJWTAuthentication(authentication.BaseAuthentication):
    """Turns a Clerk session token into a UserProfile. New accounts start as candidates."""

    def authenticate(self, request):
        header = request.headers.get('Authorization', '')
        if not header.startswith('Bearer '):
            return None
        token = header.removeprefix('Bearer ').strip()

        try:
            claims = jwt.decode(
                token,
                jwks_client.get_signing_key_from_jwt(token).key,
                algorithms=['RS256'],
                options={'verify_aud': False, 'require': ['exp', 'sub']},
                leeway=60,  # clock skew between Clerk and this machine
            )
        except jwt.ExpiredSignatureError:
            raise exceptions.AuthenticationFailed('Your session has expired. Sign in again.')
        except jwt.PyJWTError as e:
            raise exceptions.AuthenticationFailed(f'Invalid token: {e}')

        user, _ = UserProfile.objects.get_or_create(clerk_id=claims['sub'], defaults={'role': 'candidate'})
        # Present once the Clerk session token is customised with {"email": "{{user.primary_email_address}}"}.
        email = claims.get('email')
        if email and email != user.email:
            user.email = email
            user.save(update_fields=['email'])
        return user, token

    def authenticate_header(self, request):
        return 'Bearer'  # makes "not signed in" a 401 instead of a 403
