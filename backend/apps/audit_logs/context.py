"""Per-request correlation identifier."""
import contextvars
import uuid

request_id_var = contextvars.ContextVar("bloodlink_request_id", default="")


def new_request_id() -> str:
    return uuid.uuid4().hex


def current_request_id() -> str:
    return request_id_var.get()
