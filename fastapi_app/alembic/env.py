from logging.config import fileConfig
from sqlalchemy import engine_from_config
from sqlalchemy import pool
from alembic import context
import sys
import os

# ✅ Add your project path
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

# ✅ Import ALL models through the models package
from fastapi_app.core.database import Base, DATABASE_URL
from fastapi_app import models  # This imports everything from models/__init__.py

# OR import explicitly (alternative)
# from fastapi_app.models import (
#     admin_notification,
#     admin_settings,
#     ai_insights,
#     analytics,
#     department,
#     login_history,
#     module,
#     monitoring,
#     orchestration,
#     otp,
#     product,
#     project,
#     project_team,
#     role_permission,
#     team,
#     team_member,
#     ticket,
#     ticket_history,
#     user,
#     user_activity_log,
#     user_notification,
#     user_product,
#     workflow,
#     workflow_execution_log,
#     workflow_executors,
# )

# this is the Alembic Config object
config = context.config
config.set_main_option("sqlalchemy.url", DATABASE_URL.replace("%", "%%"))

# Interpret the config file for Python logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# ✅ Set target_metadata to your Base.metadata
target_metadata = Base.metadata

def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()

def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata
        )

        with context.begin_transaction():
            context.run_migrations()

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()