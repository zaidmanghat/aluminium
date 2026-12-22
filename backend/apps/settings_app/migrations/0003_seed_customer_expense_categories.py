from django.db import migrations


def seed_customer_categories(apps, schema_editor):
    ExpenseCategory = apps.get_model('settings_app', 'ExpenseCategory')
    for name in ['Transportation', 'Raw Material', 'Hardware', 'Glass']:
        ExpenseCategory.objects.get_or_create(
            name=name,
            defaults={'scope': 'CUSTOMER', 'is_system': False, 'description': 'Customer-billable expense'},
        )


def unseed_customer_categories(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('settings_app', '0002_expensecategory_scope'),
    ]

    operations = [
        migrations.RunPython(seed_customer_categories, unseed_customer_categories),
    ]
