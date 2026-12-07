import json
from decimal import Decimal, ROUND_HALF_UP
from datetime import date, datetime
from django.core.exceptions import ValidationError

TWO_PLACES = Decimal('0.01')
THREE_PLACES = Decimal('0.001')

ALLOWED_UPLOAD_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.pdf'}
MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


def quantize_money(value) -> Decimal:
    if value is None or value == '':
        return Decimal('0.00')
    return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def quantize_qty(value) -> Decimal:
    if value is None or value == '':
        return Decimal('0.000')
    return Decimal(str(value)).quantize(THREE_PLACES, rounding=ROUND_HALF_UP)


def validate_file_upload(file_obj):
    if not file_obj:
        return
    name = (getattr(file_obj, 'name', '') or '').lower()
    if not any(name.endswith(ext) for ext in ALLOWED_UPLOAD_EXTENSIONS):
        raise ValidationError(f"Unsupported file type. Allowed: {', '.join(sorted(ALLOWED_UPLOAD_EXTENSIONS))}")
    if getattr(file_obj, 'size', 0) > MAX_UPLOAD_SIZE_BYTES:
        raise ValidationError("File size must not exceed 5 MB.")


_ONES = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
]
_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']


def _int_to_words(n: int) -> str:
    if n == 0:
        return 'Zero'
    if n < 20:
        return _ONES[n]
    if n < 100:
        return (_TENS[n // 10] + (' ' + _ONES[n % 10] if n % 10 else '')).strip()
    if n < 1000:
        return (_ONES[n // 100] + ' Hundred' + (' ' + _int_to_words(n % 100) if n % 100 else '')).strip()
    if n < 1_000_000:
        return (_int_to_words(n // 1000) + ' Thousand' + (' ' + _int_to_words(n % 1000) if n % 1000 else '')).strip()
    if n < 1_000_000_000:
        return (_int_to_words(n // 1_000_000) + ' Million' + (' ' + _int_to_words(n % 1_000_000) if n % 1_000_000 else '')).strip()
    return (_int_to_words(n // 1_000_000_000) + ' Billion' + (' ' + _int_to_words(n % 1_000_000_000) if n % 1_000_000_000 else '')).strip()


def amount_to_words_pkr(amount) -> str:
    amt = quantize_money(amount)
    negative = amt < 0
    amt = abs(amt)
    rupees = int(amt)
    paisa = int((amt - Decimal(rupees)) * 100)
    parts = [f"Rupees {_int_to_words(rupees)}"]
    if paisa > 0:
        parts.append(f"and {_int_to_words(paisa)} Paisa")
    result = ' '.join(parts) + ' Only'
    return f"Minus {result}" if negative else result


def serialize_for_audit(data):
    if data is None:
        return None

    def _default(o):
        if isinstance(o, Decimal):
            return str(o)
        if isinstance(o, (date, datetime)):
            return o.isoformat()
        return str(o)

    return json.loads(json.dumps(data, default=_default))


def log_audit(user, action, entity_type, entity_id, before_data=None, after_data=None, description=''):
    from apps.audit.models import AuditLog
    AuditLog.objects.create(
        user=user if (user and getattr(user, 'is_authenticated', False)) else None,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        before_data=serialize_for_audit(before_data),
        after_data=serialize_for_audit(after_data),
        description=description,
    )
