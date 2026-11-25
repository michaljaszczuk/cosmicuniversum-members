"""Worker settings from the environment (on the VPS: /etc/cosmic-report/env via systemd).

Secrets never appear in repr() or in error messages.
"""
import os
from dataclasses import dataclass, field

REQUIRED = ["ANTHROPIC_API_KEY", "WORKER_SECRET", "SENDER_API_TOKEN", "OWNER_ALERT_EMAIL",
            "SENDER_TPL_READY", "SENDER_TPL_DELAY", "SENDER_TPL_ALERT", "SENDER_TPL_FEEDBACK", "SENDER_TPL_CLAIM", "SENDER_WAITLIST_GROUP",
            "SENDER_POLAR_GROUP"]


@dataclass(frozen=True)
class Config:
    anthropic_api_key: str = field(repr=False)
    worker_secret: str = field(repr=False)
    sender_api_token: str = field(repr=False)
    owner_alert_email: str = field(repr=False)
    sender_tpl_ready: str
    sender_tpl_delay: str
    sender_tpl_alert: str
    sender_tpl_feedback: str
    sender_tpl_claim: str  # "we got your payment, please fill in your birth details" (a Payhip payment with no form yet)
    sender_waitlist_group: str
    sender_polar_group: str
    shop_base_url: str = "https://cosmicuniversum.com"
    model_writer: str = "claude-sonnet-5-5"
    model_checker: str = "claude-sonnet-5-5"
    feedback_form_url: str = ""
    report_kind: str = "chart"  # "chart" = old Western report, "six" = six-system reading (not live yet)
    debug_dir: str = ""  # optional: a private folder for the AI report text of each order (see worker.py)


def load(env=None):
    env = os.environ if env is None else env
    missing = [k for k in REQUIRED if not env.get(k)]
    if missing:
        raise ValueError(f"missing setting(s): {', '.join(missing)} (see docs/SHOP-VPS-SETUP.md)")
    optional = {k: env[k.upper()] for k in ("shop_base_url", "model_writer", "model_checker", "feedback_form_url", "debug_dir", "report_kind")
                if env.get(k.upper())}
    return Config(**{k.lower(): env[k] for k in REQUIRED}, **optional)
