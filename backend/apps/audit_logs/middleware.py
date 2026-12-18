"""Attach a correlation id to each request and reset it afterwards."""
from .context import new_request_id, request_id_var


class RequestContextMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = request_id_var.set(new_request_id())
        request.request_id = request_id_var.get()
        try:
            return self.get_response(request)
        finally:
            request_id_var.reset(token)
