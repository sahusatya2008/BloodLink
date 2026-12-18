"""User identity and role-based access control."""
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

from common.models import TimeStampedModel, UUIDModel

ROLE_CHOICES = [
    ("registered_user", "Registered User"),
    ("donor", "Blood Donor"),
    ("blood_seeker", "Blood Seeker"),
    ("hospital_rep", "Hospital Representative"),
    ("blood_bank_rep", "Blood Bank Representative"),
    ("moderator", "Moderator"),
    ("admin", "Administrator"),
    ("super_admin", "Super Administrator"),
]

LANGUAGE_CHOICES = [
    ("en", "English"),
    ("hi", "हिन्दी"),
    ("bn", "বাংলা"),
    ("ta", "தமிழ்"),
    ("te", "తెలుగు"),
    ("mr", "मराठी"),
]


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        extra.setdefault("is_active", True)
        user = self._create_user(email, password, **extra)
        role, _ = Role.objects.get_or_create(
            code="super_admin", defaults={"name": "Super Administrator"}
        )
        user.roles.add(role)
        return user


class Role(UUIDModel, TimeStampedModel):
    code = models.CharField(max_length=40, unique=True, db_index=True)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    is_system = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.code


class User(AbstractBaseUser, PermissionsMixin, UUIDModel, TimeStampedModel):
    email = models.EmailField(unique=True, db_index=True)
    phone = models.CharField(max_length=15, unique=True, null=True, blank=True, db_index=True)
    full_name = models.CharField(max_length=200)
    date_of_birth = models.DateField(null=True, blank=True)
    profile_photo = models.ImageField(upload_to="profiles/", null=True, blank=True)

    state = models.CharField(max_length=100, blank=True)
    district = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True, db_index=True)
    locality = models.CharField(max_length=150, blank=True)
    pincode = models.CharField(max_length=10, blank=True, db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    preferred_language = models.CharField(max_length=5, choices=LANGUAGE_CHOICES, default="en")

    email_verified_at = models.DateTimeField(null=True, blank=True)
    phone_verified_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_suspended = models.BooleanField(default=False, db_index=True)
    suspension_reason = models.TextField(blank=True)
    deactivated_at = models.DateTimeField(null=True, blank=True)

    roles = models.ManyToManyField(
        Role,
        through="UserRole",
        through_fields=("user", "role"),
        related_name="users",
        blank=True,
    )

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    objects = UserManager()

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["city", "state"]),
            models.Index(fields=["is_active", "is_suspended"]),
        ]

    def __str__(self):
        return self.email

    @property
    def is_staff(self):
        return self.has_role("admin", "super_admin")

    @is_staff.setter
    def is_staff(self, value):
        # Django's admin expects a writable attribute; role-derived is_staff is
        # authoritative, so we ignore assignment. Kept for create_superuser().
        pass

    @property
    def verification_status(self):
        if self.email_verified_at and self.phone_verified_at:
            return "fully_verified"
        if self.email_verified_at or self.phone_verified_at:
            return "partially_verified"
        return "unverified"

    def has_role(self, *codes) -> bool:
        if self.is_superuser:
            return True
        return self.roles.filter(code__in=codes).exists()

    @property
    def is_admin(self) -> bool:
        return self.has_role("admin", "super_admin")

    @property
    def is_moderator(self) -> bool:
        return self.has_role("moderator", "admin", "super_admin")


class UserRole(UUIDModel, TimeStampedModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="user_roles")
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name="user_roles")
    granted_by = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="roles_granted"
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "role"], name="uniq_user_role"),
        ]
