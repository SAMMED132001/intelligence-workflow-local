from datetime import datetime

from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from fastapi_app.models.department import Department
from fastapi_app.models.project import Project
from fastapi_app.routes.project import get_projects


def _project(project_id: int, created_at: datetime) -> Project:
    return Project(
        id=project_id,
        user_id=1,
        name=f"Project {project_id}",
        description="Pagination regression test",
        priority="Medium",
        status="Active",
        created_at=created_at,
    )


def test_second_page_remains_complete_after_creating_project():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Department.__table__.create(engine)
    Project.__table__.create(engine)
    created_at = datetime(2026, 9, 15, 12, 0, 0)

    with Session(engine) as db:
        db.add_all(_project(project_id, created_at) for project_id in range(1, 26))
        db.commit()

        original_page_two = get_projects(page=2, limit=10, db=db)
        assert [project.id for project in original_page_two] == list(range(15, 5, -1))

        db.add(_project(26, created_at))
        db.commit()

        page_two_after_create = get_projects(page=2, limit=10, db=db)

        assert len(page_two_after_create) == 10
        assert [project.id for project in page_two_after_create] == list(range(16, 6, -1))
        assert all(project.id <= 25 for project in page_two_after_create)
