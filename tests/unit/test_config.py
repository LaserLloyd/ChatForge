"""config.py: defaults, TOML round trip, env override, validation, update_config."""

import logging
import tomllib

import pytest
from pydantic import ValidationError

from chatforge import config as config_mod
from chatforge.config import (
    AppConfig,
    ProviderSpec,
    Timeouts,
    find_unknown_keys,
    load_config,
    normalize_base_url,
    parse_hotkey,
    save_config,
    update_config,
    validate_config,
)
from chatforge.errors import ConfigError
from chatforge.paths import Paths


@pytest.fixture
def paths(chatforge_home):
    return Paths.default()


# --- ProviderSpec / Timeouts ------------------------------------------------


def test_timeouts_defaults():
    t = Timeouts()
    assert (t.connect_s, t.stall_s, t.wall_s) == (10, 90, 600)


def test_provider_spec_defaults_and_env_name_rule():
    spec = ProviderSpec(id="x", kind="openai", display_name="X")
    assert spec.supports_tools is True
    assert spec.max_output_tokens == 2048
    assert spec.timeouts == Timeouts()
    assert spec.builtin is False
    assert (
        ProviderSpec(id="x", kind="openai", display_name="X", api_key_env="A_B1").api_key_env
        == "A_B1"
    )
    for bad in ("lower", "1ABC", "A B", "A-B", "", "A" * 65 + "B"):
        if bad == "":
            continue  # empty means "no env var"
        with pytest.raises(ValueError):
            ProviderSpec(id="x", kind="openai", display_name="X", api_key_env=bad)


# --- defaults ---------------------------------------------------------------


def test_defaults_match_plan(paths):
    cfg = load_config(paths)
    assert cfg.schema_version == 5
    assert cfg.chat.provider == "local-npu"
    assert cfg.chat.model == "OpenVINO/Qwen2.5-1.5B-Instruct-int4-ov"
    assert cfg.chat.max_prompt_chars == 4000
    assert cfg.chat.max_tool_rounds == 6
    assert cfg.chat.fallback_provider == ""
    assert cfg.chat.fallback_model == ""
    assert cfg.chat.show_reasoning == "collapsed"
    assert cfg.local.device == "NPU"
    assert cfg.local.idle_unload_minutes == 10
    assert cfg.local.max_prompt_len == 4096
    assert cfg.local.ovms_variant == config_mod.default_ovms_variant()
    assert cfg.local.ovms_version == "2026.4.0"
    assert cfg.local.extra_args == []
    assert cfg.tools.enabled == [
        "web_search",
        "news_search",
        "fetch_url",
        "weather",
        "wikipedia",
        "exchange_rate",
        "current_datetime",
        "calculator",
        "create_document",
    ]
    assert cfg.tools.attachment_max_chars == 200_000
    assert cfg.tools.documents_dir == ""
    assert cfg.tools.location == ""
    assert cfg.tools.units == "metric"
    assert cfg.ui.theme == "glacier"
    assert cfg.ui.hotkey == "Ctrl+Alt+C"
    assert cfg.ui.show_on_reply is True
    assert cfg.startup.autostart is False  # opt-in since 0.2.0
    assert cfg.startup.autostart_asked is False
    assert cfg.logging.level == "INFO"
    assert cfg.logging.max_bytes == 5_000_000
    assert cfg.logging.backup_count == 3
    assert cfg.hf.endpoint == "https://huggingface.co"
    assert cfg.hf.default_author == "OpenVINO"


def test_removed_keys_are_gone():
    cfg = AppConfig()
    assert not hasattr(cfg.local, "enable_prefix_caching")
    assert not hasattr(cfg.local, "port")
    assert not hasattr(cfg.ui, "themes")


def test_seed_providers(paths):
    cfg = load_config(paths)
    assert set(cfg.providers) == {"local-npu", "minimax", "studioforge", "openai", "deepseek"}
    sf = cfg.providers["studioforge"]
    assert (sf.kind, sf.base_url, sf.key_required) == ("openai", "http://localhost:1234/v1", None)
    assert sf.api_key_env == "STUDIOFORGE_API_KEY"
    oa = cfg.providers["openai"]
    assert (oa.base_url, oa.models, oa.quirks) == (
        "https://api.openai.com/v1",
        ["gpt-4o-mini", "gpt-4o"],
        ["openai"],
    )
    ds = cfg.providers["deepseek"]
    assert (ds.base_url, ds.models, ds.quirks) == (
        "https://api.deepseek.com/v1",
        ["deepseek-chat", "deepseek-reasoner"],
        ["deepseek"],
    )
    assert ds.docs_url == "https://platform.deepseek.com/api_keys"
    local = cfg.providers["local-npu"]
    assert (local.kind, local.display_name, local.builtin, local.quirks) == (
        "ovms",
        "Local (NPU)",
        True,
        ["ovms"],
    )
    mm = cfg.providers["minimax"]
    assert mm.id == "minimax"
    assert mm.kind == "openai"
    assert mm.region == "international"
    assert mm.base_url == "https://api.minimax.io/v1"
    assert mm.api_key_env == "MINIMAX_API_KEY"
    assert mm.models == [
        "MiniMax-M3",
        "MiniMax-M2.7-highspeed",
        "MiniMax-M2.7",
        "MiniMax-M3.1-Flash-Preview",
    ]
    assert mm.default_model == "MiniMax-M3"
    assert mm.quirks == ["minimax"]
    assert mm.max_output_tokens == 4096
    assert mm.temperature == 1.0
    assert mm.extra_body == {"reasoning_split": True}
    assert mm.timeouts == Timeouts(connect_s=10, stall_s=90, wall_s=600)


# --- file round trip ---------------------------------------------------------


def test_load_creates_file_with_defaults(paths):
    assert not paths.config_file.exists()
    cfg = load_config(paths)
    assert paths.config_file.is_file()
    raw = tomllib.loads(paths.config_file.read_text(encoding="utf-8"))
    assert raw["schema_version"] == 5
    assert raw["providers"]["minimax"]["base_url"] == "https://api.minimax.io/v1"
    assert "id" not in raw["providers"]["minimax"]
    assert "themes" not in raw["ui"]
    assert "port" not in raw["local"]
    assert load_config(paths) == cfg


def test_save_and_reload_round_trip(paths):
    cfg = load_config(paths)
    cfg.chat.system_prompt = 'Line one "quoted"\nLine two \u00e9\u4e2d'
    cfg.local.extra_args = ["--plugin_config", '{"NPUW_LLM_GENERATE_HINT":"BEST_PERF"}']
    cfg.ui.theme = "midnight-gold"
    cfg.providers["custom"] = ProviderSpec(
        id="custom",
        kind="openai",
        display_name="My API",
        base_url="http://127.0.0.1:1234/v1",
        api_key_env="MY_API_KEY",
        models=["a", "b"],
        temperature=0.2,
        extra_body={"top_k": 5, "nested": {"x": [1, 2]}},
    )
    save_config(cfg, paths)
    assert load_config(paths) == cfg
    assert not list(paths.home.glob("*.tmp"))


def test_save_is_atomic_when_replace_fails(paths, monkeypatch):
    cfg = load_config(paths)
    before = paths.config_file.read_bytes()
    cfg.ui.theme = "glacier"

    def boom(*_a, **_k):
        raise PermissionError("locked")

    monkeypatch.setattr(config_mod.os, "replace", boom)
    monkeypatch.setattr(config_mod.time, "sleep", lambda _s: None)
    with pytest.raises(ConfigError):
        save_config(cfg, paths)
    assert paths.config_file.read_bytes() == before
    assert not list(paths.home.glob("*.tmp"))


def test_partial_file_fills_defaults_and_keeps_seeds(paths):
    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_text(
        '[local]\ndevice = "gpu"\n\n[providers.minimax]\nregion = "china"\n'
        'base_url = "https://api.minimaxi.com/v1"\n',
        encoding="utf-8",
    )
    cfg = load_config(paths)
    assert cfg.local.device == "GPU"
    assert cfg.chat.provider == "local-npu"
    assert cfg.providers["minimax"].region == "china"
    assert cfg.providers["minimax"].models[0] == "MiniMax-M3"  # merged over the seed
    assert cfg.providers["minimax"].id == "minimax"
    assert cfg.providers["local-npu"].builtin is True  # seed re-added


def test_custom_provider_from_file(paths):
    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_text(
        '[providers.acme]\nkind = "openai"\ndisplay_name = "Acme"\n'
        'base_url = "https://api.acme.example/v1/"\napi_key_env = "ACME_KEY"\n',
        encoding="utf-8",
    )
    cfg = load_config(paths)
    assert cfg.providers["acme"].id == "acme"
    assert cfg.providers["acme"].base_url == "https://api.acme.example/v1"
    assert cfg.providers["acme"].builtin is False


# --- unknown keys ------------------------------------------------------------


def test_unknown_keys_warn_but_do_not_crash(paths, caplog):
    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_text(
        'mystery = 1\n[local]\nport = 18611\nenable_prefix_caching = true\ndevice = "CPU"\n'
        '[ui]\nthemes = ["a"]\n[providers.minimax]\nbogus = 2\n[providers.minimax.timeouts]\nx = 1\n',
        encoding="utf-8",
    )
    with caplog.at_level(logging.WARNING, logger="chatforge.config"):
        cfg = load_config(paths)
    assert cfg.local.device == "CPU"
    text = "\n".join(r.getMessage() for r in caplog.records)
    for key in (
        "mystery",
        "local.port",
        "local.enable_prefix_caching",
        "ui.themes",
        "providers.minimax.bogus",
        "providers.minimax.timeouts.x",
    ):
        assert key in text


def test_find_unknown_keys_ignores_extra_body_contents():
    raw = {
        "providers": {"m": {"extra_body": {"anything": {"goes": 1}}, "timeouts": {"stall_s": 5}}}
    }
    assert find_unknown_keys(raw) == []


# --- env override ------------------------------------------------------------


def test_env_override(paths, monkeypatch):
    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_text(
        '[local]\ndevice = "CPU"\nidle_unload_minutes = 3\n', encoding="utf-8"
    )
    monkeypatch.setenv("CHATFORGE_LOCAL__DEVICE", "gpu")
    monkeypatch.setenv("CHATFORGE_CHAT__MAX_TOOL_ROUNDS", "2")
    monkeypatch.setenv("CHATFORGE_UI__STICKY", "false")
    cfg = load_config(paths)
    assert cfg.local.device == "GPU"
    assert cfg.local.idle_unload_minutes == 3  # file value still applies
    assert cfg.chat.max_tool_rounds == 2
    assert cfg.ui.sticky is False


def test_env_override_beats_file_but_is_not_written_on_first_run(paths, monkeypatch):
    monkeypatch.setenv("CHATFORGE_LOCAL__DEVICE", "CPU")
    cfg = load_config(paths)
    assert cfg.local.device == "CPU"
    assert tomllib.loads(paths.config_file.read_text(encoding="utf-8"))["local"]["device"] == "NPU"


def test_env_override_is_not_persisted_by_update(paths, monkeypatch):
    load_config(paths)
    monkeypatch.setenv("CHATFORGE_LOCAL__DEVICE", "CPU")
    cfg = load_config(paths)
    new, _ = update_config(cfg, {"ui": {"theme": "glacier"}}, paths)
    assert new.local.device == "CPU"  # effective value still overridden
    on_disk = tomllib.loads(paths.config_file.read_text(encoding="utf-8"))
    assert on_disk["local"]["device"] == "NPU"
    assert on_disk["ui"]["theme"] == "glacier"


def test_env_invalid_value_raises(paths, monkeypatch):
    monkeypatch.setenv("CHATFORGE_LOCAL__DEVICE", "TPU")
    with pytest.raises(ConfigError):
        load_config(paths)


# --- validation --------------------------------------------------------------


@pytest.mark.parametrize(
    ("section", "patch"),
    [
        ("local.device", {"local": {"device": "TPU"}}),
        ("local.idle_unload_minutes", {"local": {"idle_unload_minutes": -1}}),
        ("local.max_prompt_len", {"local": {"max_prompt_len": 1023}}),
        ("local.max_prompt_len", {"local": {"max_prompt_len": 8193}}),
        ("ui.hotkey", {"ui": {"hotkey": "Space"}}),
        ("ui.hotkey", {"ui": {"hotkey": "Ctrl+"}}),
        ("ui.hotkey", {"ui": {"hotkey": "Ctrl+Alt"}}),
        ("ui.hotkey", {"ui": {"hotkey": "Hyper+K"}}),
        ("ui.hotkey", {"ui": {"hotkey": "Ctrl+F25"}}),
        ("ui.theme", {"ui": {"theme": "Bad Theme!"}}),
        ("chat.temperature", {"chat": {"temperature": 3}}),
        ("chat.show_reasoning", {"chat": {"show_reasoning": "yes"}}),
        ("logging.level", {"logging": {"level": "LOUD"}}),
        (
            "providers.minimax.base_url",
            {"providers": {"minimax": {"base_url": "ftp://x.example/v1"}}},
        ),
        ("providers.minimax.base_url", {"providers": {"minimax": {"base_url": "localhost:1234"}}}),
        (
            "providers.minimax.base_url",
            {"providers": {"minimax": {"base_url": "https://user:pw@api.minimax.io/v1"}}},
        ),
        (
            "providers.minimax.api_key_env",
            {"providers": {"minimax": {"api_key_env": "minimax_key"}}},
        ),
        (
            "providers.minimax.timeouts.stall_s",
            {"providers": {"minimax": {"timeouts": {"stall_s": 0}}}},
        ),
        ("hf.endpoint", {"hf": {"endpoint": "file:///etc"}}),
    ],
)
def test_validation_errors(paths, section, patch):
    cfg = load_config(paths)
    before = paths.config_file.read_bytes()
    with pytest.raises(ConfigError) as exc:
        update_config(cfg, patch, paths)
    assert exc.value.code == "invalid_config"
    assert section in exc.value.details["errors"]
    assert paths.config_file.read_bytes() == before  # nothing written


def test_invalid_file_raises_config_error(paths):
    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_text("[local]\nmax_prompt_len = 99999\n", encoding="utf-8")
    with pytest.raises(ConfigError) as exc:
        load_config(paths)
    assert "local.max_prompt_len" in exc.value.details["errors"]


def test_invalid_toml_raises_and_recover_resets(paths):
    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_text("this is = = not toml", encoding="utf-8")
    with pytest.raises(ConfigError):
        load_config(paths)
    cfg = load_config(paths, recover=True)
    assert cfg.local.device == "NPU"
    backups = list(paths.home.glob("config.toml.*.bad"))
    assert len(backups) == 1 and backups[0].read_text(encoding="utf-8") == "this is = = not toml"
    assert load_config(paths) == cfg


def test_recovery_never_overwrites_an_earlier_backup(paths):
    paths.home.mkdir(parents=True, exist_ok=True)
    for text in ("first = = broken", "second = = broken", "third = = broken"):
        paths.config_file.write_text(text, encoding="utf-8")
        load_config(paths, recover=True)
    saved = sorted(p.read_text(encoding="utf-8") for p in paths.home.glob("config.toml.*.bad"))
    assert saved == ["first = = broken", "second = = broken", "third = = broken"]


def test_only_the_newest_backups_are_kept(paths):
    paths.home.mkdir(parents=True, exist_ok=True)
    for i in range(config_mod.BAD_BACKUPS_KEPT + 3):
        paths.config_file.write_text(f"bad{i} = =", encoding="utf-8")
        load_config(paths, recover=True)
    assert len(list(paths.home.glob("config.toml.*.bad"))) == config_mod.BAD_BACKUPS_KEPT


def test_save_uses_a_per_process_temp_name_and_removes_it_on_error(paths, monkeypatch):
    import os

    seen: list[str] = []
    real_replace = os.replace

    def spy(src, dst):
        seen.append(os.path.basename(src))
        return real_replace(src, dst)

    monkeypatch.setattr(os, "replace", spy)
    save_config(validate_config({}), paths)
    assert seen == [f"config.toml.{os.getpid()}.tmp"]

    def broken_fsync(fd):
        raise OSError("disk full")

    monkeypatch.setattr(os, "fsync", broken_fsync)
    with pytest.raises(ConfigError):
        save_config(validate_config({}), paths)
    assert not list(paths.home.glob("*.tmp"))

    monkeypatch.setattr(os, "fsync", lambda fd: None)

    def deny(src, dst):
        raise OSError("read-only")

    monkeypatch.setattr(os, "replace", deny)
    with pytest.raises(ConfigError):
        save_config(validate_config({}), paths)
    assert not list(paths.home.glob("*.tmp"))


# --- documents_dir and the bridge-readonly keys -----------------------------


def test_documents_dir_refuses_roots_profile_and_startup(tmp_path, monkeypatch, caplog):
    home = tmp_path / "profile"
    appdata = home / "AppData" / "Roaming"
    startup = appdata / "Microsoft" / "Windows" / "Start Menu" / "Programs" / "Startup"
    startup.mkdir(parents=True)
    monkeypatch.setenv("HOME", str(home))
    monkeypatch.setenv("USERPROFILE", str(home))
    monkeypatch.setenv("APPDATA", str(appdata))
    for bad in ("/", str(home), "~", str(startup), str(startup / "sub")):
        with caplog.at_level(logging.WARNING, logger="chatforge.config"):
            cfg = validate_config({"tools": {"documents_dir": bad}})
        assert cfg.tools.documents_dir == "", bad
    assert "using the default Documents folder" in caplog.text
    fine = str(home / "Documents" / "ChatForge")
    assert validate_config({"tools": {"documents_dir": fine}}).tools.documents_dir == fine
    assert validate_config({"tools": {"documents_dir": ""}}).tools.documents_dir == ""


def test_readonly_changes_drops_same_values_and_reports_changes():
    cfg = validate_config({"tools": {"documents_dir": "/data/docs"}})
    patch = {"tools": {"documents_dir": "/data/docs", "location": "Oslo"}}
    kept, refused = config_mod.readonly_changes(cfg, patch)
    assert kept == {"tools": {"location": "Oslo"}} and refused == []
    kept, refused = config_mod.readonly_changes(
        cfg, {"tools.block_private_addresses": False, "tools.documents_dir": "/etc"}
    )
    assert kept == {} and sorted(refused) == [
        "tools.block_private_addresses",
        "tools.documents_dir",
    ]


def test_boundary_values_accepted():
    assert (
        AppConfig.model_validate({"local": {"max_prompt_len": 1024}}).local.max_prompt_len == 1024
    )
    assert (
        AppConfig.model_validate({"local": {"max_prompt_len": 8192}}).local.max_prompt_len == 8192
    )
    assert (
        AppConfig.model_validate({"local": {"idle_unload_minutes": 0}}).local.idle_unload_minutes
        == 0
    )


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Ctrl+Alt+Space", (("Ctrl", "Alt"), "Space")),
        ("alt+ctrl+space", (("Ctrl", "Alt"), "Space")),
        ("Shift+Win+f12", (("Shift", "Win"), "F12")),
        ("Control+K", (("Ctrl",), "K")),
        ("Ctrl+Shift+1", (("Ctrl", "Shift"), "1")),
        ("Ctrl+Alt+Esc", (("Ctrl", "Alt"), "Esc")),
    ],
)
def test_parse_hotkey(text, expected):
    assert parse_hotkey(text) == expected


def test_hotkey_is_normalised_in_config():
    assert (
        AppConfig.model_validate({"ui": {"hotkey": "alt+ctrl+space"}}).ui.hotkey == "Ctrl+Alt+Space"
    )


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("http://127.0.0.1:1234/v1/", "http://127.0.0.1:1234/v1"),
        ("  https://api.example.com/v1  ", "https://api.example.com/v1"),
        ("https://api.example.com", "https://api.example.com"),
    ],
)
def test_normalize_base_url_ok(url, expected):
    assert normalize_base_url(url) == expected


@pytest.mark.parametrize(
    "url",
    [
        "",
        "   ",
        "file:///c:/x",
        "ftp://x.example",
        "localhost:1234",
        "http://",
        "http://u@host/v1",
        "http://u:p@host/v1",
        "https://host/v1?key=1",
        "https://host:notaport/v1",
    ],
)
def test_normalize_base_url_rejects(url):
    with pytest.raises(ValueError):
        normalize_base_url(url)


# --- update_config -----------------------------------------------------------


def test_update_config_persists_and_returns_new(paths):
    cfg = load_config(paths)
    new, restart = update_config(
        cfg, {"ui": {"theme": "forest"}, "chat": {"max_tool_rounds": 2}}, paths
    )
    assert restart == []
    assert new.ui.theme == "forest"
    assert cfg.ui.theme == "glacier"  # input not mutated
    assert load_config(paths) == new


def test_show_on_reply_is_saved_without_a_restart(paths):
    cfg = load_config(paths)
    new, restart = update_config(cfg, {"ui": {"show_on_reply": False}}, paths)
    assert restart == []
    assert new.ui.show_on_reply is False
    assert load_config(paths).ui.show_on_reply is False


@pytest.mark.parametrize(
    ("patch", "expected"),
    [
        ({"local": {"device": "GPU"}}, ["local.device"]),
        ({"local": {"max_prompt_len": 2048}}, ["local.max_prompt_len"]),
        ({"local": {"extra_args": ["--x"]}}, ["local.extra_args"]),
        (
            # the other one than the platform's default
            {
                "local": {
                    "ovms_variant": "python_on"
                    if config_mod.default_ovms_variant() == "python_off"
                    else "python_off"
                }
            },
            ["local.ovms_variant"],
        ),
        (
            {"local": {"device": "CPU", "max_prompt_len": 1024, "extra_args": ["a"]}},
            ["local.device", "local.max_prompt_len", "local.extra_args"],
        ),
        ({"local": {"idle_unload_minutes": 0}}, []),
        ({"local": {"enable_thinking": True, "autoload_on_open": False}}, []),
        ({"local": {"device": "NPU"}}, []),  # same value: not a change
    ],
)
def test_restart_keys(paths, patch, expected):
    cfg = load_config(paths)
    _new, restart = update_config(cfg, patch, paths)
    assert restart == expected


def test_update_config_dotted_keys(paths):
    cfg = load_config(paths)
    new, restart = update_config(cfg, {"local.device": "gpu", "ui.margin": 20}, paths)
    assert new.local.device == "GPU"
    assert new.ui.margin == 20
    assert restart == ["local.device"]


def test_update_config_rejects_unknown_keys(paths):
    cfg = load_config(paths)
    with pytest.raises(ConfigError) as exc:
        update_config(cfg, {"local": {"port": 1}}, paths)
    assert "local.port" in exc.value.details["errors"]
    with pytest.raises(ConfigError):
        update_config(cfg, {"nonsense": {"a": 1}}, paths)


def test_update_config_provider_crud(paths):
    cfg = load_config(paths)
    spec = {
        "kind": "openai",
        "display_name": "Acme",
        "base_url": "https://api.acme.example/v1",
        "api_key_env": "ACME_KEY",
        "models": ["acme-1"],
    }
    new, _ = update_config(cfg, {"providers": {"acme": spec}}, paths)
    assert new.providers["acme"].id == "acme"
    assert "acme" in load_config(paths).providers
    # partial edit merges
    new, _ = update_config(new, {"providers": {"acme": {"default_model": "acme-1"}}}, paths)
    assert new.providers["acme"].default_model == "acme-1"
    assert new.providers["acme"].base_url == "https://api.acme.example/v1"
    # remove
    new, _ = update_config(new, {"providers": {"acme": None}}, paths)
    assert "acme" not in new.providers
    assert "acme" not in load_config(paths).providers
    # builtin refused
    with pytest.raises(ConfigError):
        update_config(new, {"providers": {"local-npu": None}}, paths)


def test_update_config_without_existing_file(paths):
    cfg = AppConfig()
    new, restart = update_config(cfg, {"local": {"device": "GPU"}}, paths)
    assert restart == ["local.device"]
    assert paths.config_file.is_file()
    assert load_config(paths).local.device == "GPU"


# --- schema migrations -------------------------------------------------------


def _write_raw(paths, data):
    import tomli_w

    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_text(tomli_w.dumps(data), encoding="utf-8")


def test_migrate_v1_turns_on_new_tools_and_moves_the_default_prompt(paths):
    _write_raw(
        paths,
        {
            "schema_version": 1,
            "chat": {"system_prompt": config_mod.LEGACY_SYSTEM_PROMPT, "max_tool_rounds": 4},
            "tools": {"enabled": ["web_search", "calculator"]},
        },
    )
    cfg = load_config(paths)
    assert cfg.schema_version == 5
    assert cfg.tools.enabled == [
        "web_search",
        "calculator",
        "news_search",
        "weather",
        "wikipedia",
        "exchange_rate",
        "create_document",
    ]
    assert cfg.chat.system_prompt == config_mod.DEFAULT_SYSTEM_PROMPT
    assert cfg.chat.max_tool_rounds == 6
    raw = tomllib.loads(paths.config_file.read_text(encoding="utf-8"))
    assert raw["schema_version"] == 5
    assert "weather" in raw["tools"]["enabled"]
    assert load_config(paths) == cfg  # a second load changes nothing


def test_migrate_v1_keeps_user_choices(paths):
    _write_raw(
        paths,
        {
            "schema_version": 1,
            "chat": {"system_prompt": "You are a pirate.", "max_tool_rounds": 2},
            "tools": {"enabled": []},
        },
    )
    cfg = load_config(paths)
    assert cfg.tools.enabled == []  # "no tools" stays "no tools"
    assert cfg.chat.system_prompt == "You are a pirate."
    assert cfg.chat.max_tool_rounds == 2


def test_migrate_v2_turns_on_create_document_once(paths):
    # A v2 file was written before create_document existed, and Settings had no box for it.
    enabled = ["web_search", "news_search", "fetch_url", "weather", "calculator"]
    _write_raw(paths, {"schema_version": 2, "tools": {"enabled": enabled}})
    cfg = load_config(paths)
    assert cfg.schema_version == 5
    assert cfg.tools.enabled == [*enabled, "create_document"]
    raw = tomllib.loads(paths.config_file.read_text(encoding="utf-8"))
    assert raw["schema_version"] == 5
    assert raw["tools"]["enabled"] == [*enabled, "create_document"]
    # Switched off again after the migration, it stays off.
    update_config(cfg, {"tools": {"enabled": enabled}}, paths)
    assert load_config(paths).tools.enabled == enabled


def test_migrate_v2_keeps_no_tools_and_an_existing_create_document():
    out, changed = config_mod.migrate_raw({"schema_version": 2, "tools": {"enabled": []}})
    assert changed is True
    assert out == {
        "schema_version": 5,
        "tools": {"enabled": []},
        "startup": {"autostart": True, "autostart_asked": True},
    }
    raw = {"schema_version": 2, "tools": {"enabled": ["create_document", "calculator"]}}
    out, _ = config_mod.migrate_raw(raw)
    assert out["tools"]["enabled"] == ["create_document", "calculator"]
    assert raw["schema_version"] == 2, "the input was changed in place"


@pytest.mark.parametrize("hide_on_blur", [True, False])
def test_migrate_v3_makes_the_popup_sticky(paths, hide_on_blur):
    # Every v3 file holds ui.hide_on_blur (the whole config is saved), so it says nothing
    # about a choice: sticky starts on, and a later choice is kept.
    _write_raw(paths, {"schema_version": 3, "ui": {"hide_on_blur": hide_on_blur, "width": 500}})
    cfg = load_config(paths)
    assert cfg.schema_version == 5
    assert cfg.ui.sticky is True and cfg.ui.width == 500
    raw = tomllib.loads(paths.config_file.read_text(encoding="utf-8"))
    assert "hide_on_blur" not in raw["ui"] and raw["ui"]["sticky"] is True
    update_config(cfg, {"ui": {"sticky": False}}, paths)
    assert load_config(paths).ui.sticky is False


def test_migrate_raw_is_a_no_op_at_the_current_version():
    raw = {"schema_version": 5, "tools": {"enabled": ["calculator"]}}
    out, changed = config_mod.migrate_raw(raw)
    assert changed is False
    assert out is raw


def test_location_is_normalised_and_bounded():
    cfg = config_mod.validate_config({"tools": {"location": "  Lisbon,   Portugal "}})
    assert cfg.tools.location == "Lisbon, Portugal"
    from pydantic import ValidationError

    with pytest.raises(ValidationError):
        config_mod.validate_config({"tools": {"location": "x" * 101}})


def test_key_required_and_docs_url_fields():
    spec = ProviderSpec(id="x", kind="openai", display_name="X")
    assert spec.key_required is None and spec.docs_url is None
    with pytest.raises(ValueError):
        ProviderSpec(id="x", kind="openai", display_name="X", docs_url="ftp://nope")


def test_local_precompile_and_npu_fallback_settings():
    cfg = validate_config({})
    assert cfg.local.precompile is True and cfg.local.npu_fallback_device == "GPU"
    cfg = validate_config({"local": {"precompile": False, "npu_fallback_device": "cpu"}})
    assert cfg.local.precompile is False and cfg.local.npu_fallback_device == "CPU"
    assert validate_config(
        {"local": {"npu_fallback_device": "None"}}
    ).local.npu_fallback_device == ("none")
    with pytest.raises(ValidationError):
        validate_config({"local": {"npu_fallback_device": "TPU"}})


# --- a settings file that is damaged, locked or read-only ------------------ #


@pytest.fixture(autouse=True)
def _fresh_notice(monkeypatch):
    monkeypatch.setattr(config_mod, "_load_notice", None)
    monkeypatch.setattr(config_mod, "_LOCK_RETRY_S", (0, 0, 0))


def _write(paths, data: bytes) -> None:
    paths.home.mkdir(parents=True, exist_ok=True)
    paths.config_file.write_bytes(data)


@pytest.mark.parametrize(
    "data",
    [b"\x00" * 200, b"[ui]\nhotkey = 'Ct", b"\xff\xfe\x00\xd8", b"[ui\n", b"\x81\x8d\x00"],
    ids=["zeros", "half-written", "bad utf-16", "syntax", "binary"],
)
def test_a_damaged_file_starts_with_defaults_keeps_a_copy_and_says_so(paths, data):
    _write(paths, data)
    with pytest.raises(ConfigError):
        load_config(paths)
    cfg = load_config(paths, recover=True)
    assert cfg.ui.hotkey == "Ctrl+Alt+C"
    (backup,) = paths.home.glob("config.toml.*.bad")
    assert backup.read_bytes() == data
    notice = config_mod.take_load_notice()
    assert "standard settings" in notice and backup.name in notice
    assert config_mod.take_load_notice() is None  # said once
    assert load_config(paths) == cfg and config_mod.take_load_notice() is None


@pytest.mark.parametrize("encoding", ["utf-8-sig", "utf-16", "utf-16-le"])
def test_a_file_saved_by_another_editor_is_read(paths, encoding):
    text = "schema_version = 5\r\n[chat]\r\ninstructions = 'José 田中'\r\n"
    if encoding == "utf-16-le":
        text = "\ufeff" + text
    _write(paths, text.encode(encoding))
    assert load_config(paths).chat.instructions == "José 田中"


def test_a_file_in_the_pc_s_own_character_set_is_read(paths, monkeypatch):
    monkeypatch.setattr(config_mod.locale, "getencoding", lambda: "cp1252")
    _write(paths, "schema_version = 5\n[chat]\ninstructions = 'José'\n".encode("cp1252"))
    assert load_config(paths).chat.instructions == "José"


def test_an_empty_file_is_a_new_install(paths):
    _write(paths, b"")
    cfg = load_config(paths, recover=True)
    # Not "someone who ran an old version and had autostart switched on for them".
    assert cfg == validate_config({}) and not cfg.startup.autostart
    new, _ = update_config(cfg, {"ui": {"hotkey": "Ctrl+Alt+K"}}, paths)
    assert not new.startup.autostart and not load_config(paths).startup.autostart


def test_one_wrong_value_does_not_cost_the_others(paths):
    text = """
schema_version = 5
[chat]
instructions = "keep me"
max_tool_rounds = "many"
[local]
max_prompt_len = 99999
[providers.mine]
kind = "openai"
display_name = "Mine"
base_url = "ftp://nope"
"""
    _write(paths, text.encode())
    cfg = load_config(paths, recover=True)
    assert cfg.chat.instructions == "keep me"
    assert cfg.chat.max_tool_rounds == 6 and cfg.local.max_prompt_len == 4096
    notice = config_mod.take_load_notice()
    assert "chat.max_tool_rounds" in notice and "local.max_prompt_len" in notice
    assert "keep me" in next(paths.home.glob("*.bad")).read_text(encoding="utf-8")
    assert load_config(paths) == cfg  # the repaired file loads cleanly


def test_a_locked_file_is_never_replaced(paths, monkeypatch):
    from pathlib import Path

    text = b"schema_version = 5\n[chat]\ninstructions = 'mine'\n"
    _write(paths, text)
    real, failures = Path.read_bytes, [2]

    def read(self):
        if self.name == "config.toml" and failures[0]:
            failures[0] -= 1
            raise PermissionError(13, "in use")
        return real(self)

    monkeypatch.setattr(Path, "read_bytes", read)
    assert load_config(paths).chat.instructions == "mine"  # a short lock is waited out

    failures[0] = 1000
    cfg = load_config(paths, recover=True)
    assert cfg.chat.instructions == "" and "in use" in config_mod.take_load_notice()
    with pytest.raises(ConfigError) as exc:
        update_config(cfg, {"ui": {"hotkey": "Ctrl+Alt+K"}}, paths)
    assert exc.value.code == config_mod.UNREADABLE and exc.value.hint
    failures[0] = 0
    assert paths.config_file.read_bytes() == text
    assert not list(paths.home.glob("*.bad"))


def test_a_folder_that_cannot_be_written_does_not_stop_the_start(paths, monkeypatch):
    def refuse(_src, _dst):
        raise PermissionError(13, "Access is denied")

    monkeypatch.setattr(config_mod.os, "replace", refuse)
    monkeypatch.setattr(config_mod.time, "sleep", lambda _s: None)
    assert load_config(paths, recover=True) == validate_config({})
    assert "could not be saved" in config_mod.take_load_notice()
    with pytest.raises(ConfigError) as exc:
        load_config(paths)
    assert "Errno" not in exc.value.message + exc.value.hint
    assert not list(paths.home.glob("*.tmp"))


def test_a_read_only_file_says_how_to_unlock_it(paths):
    import os
    import stat

    cfg = load_config(paths)
    paths.config_file.chmod(stat.S_IREAD)
    try:
        if os.name != "nt":
            pytest.skip("replacing a read-only file is allowed on Linux")
        with pytest.raises(ConfigError) as exc:
            update_config(cfg, {"ui": {"hotkey": "Ctrl+Alt+K"}}, paths)
        assert "read-only" in exc.value.hint and "Properties" in exc.value.hint
        assert exc.value.hint in exc.value.details["errors"]["config"]  # what Settings shows
    finally:
        paths.config_file.chmod(stat.S_IREAD | stat.S_IWRITE)


def test_read_config_writes_nothing(paths):
    old = b"schema_version = 1\n[ui]\nhotkey = 'Ctrl+Alt+K'\n"
    _write(paths, old)
    assert config_mod.read_config(paths).ui.hotkey == "Ctrl+Alt+K"
    assert paths.config_file.read_bytes() == old
