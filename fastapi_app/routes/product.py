from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from fastapi_app.core.database import get_db
from fastapi_app.models.product import Product
from fastapi_app.routes.auth import get_current_user

#router = APIRouter(tags=["Product Management"])

@router.post("/products")
def create_product(
    name: str,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    if current_user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Not authorized")

    new_product = Product(name=name)

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return {"message": "Product created successfully"}

@router.put("/products/{id}")
def update_product(id: int, name: str, db: Session = Depends(get_db)):

    product = db.query(Product).filter(Product.id == id).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    product.name = name
    db.commit()

    return {"message": "Product updated"}

@router.delete("/products/{id}")
def delete_product(id: int, db: Session = Depends(get_db)):

    product = db.query(Product).filter(Product.id == id).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    db.delete(product)
    db.commit()

    return {"message": "Product deleted"}

@router.get("/products/{id}")
def get_single_product(id: int, db: Session = Depends(get_db)):

    product = db.query(Product).filter(Product.id == id).first()

    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    return product