from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi_app.core.database import get_db
from fastapi_app.models.user_product import UserProduct
from fastapi_app.models.product import Product
from fastapi_app.models.user import User
from fastapi_app.routes.auth import get_current_user

router = APIRouter(tags=["User Products"])

@router.post("/user/products")
def add_product(product_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    # Automatically use logged-in user
    user_id = current_user.id

    # Check if already selected
    existing = db.query(UserProduct).filter(UserProduct.user_id == user_id, UserProduct.product_id == product_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Product already selected by user")

    user_product = UserProduct(user_id=user_id, product_id=product_id)
    db.add(user_product)
    db.commit()
    return {"message": "Product added"}

@router.delete("/user/products/{product_id}")
def remove_product(product_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    user_id = current_user.id
    mapping = db.query(UserProduct).filter(UserProduct.user_id == user_id, UserProduct.product_id == product_id).first()
    if not mapping:
        raise HTTPException(status_code=404, detail="Product not selected by user")
    db.delete(mapping)
    db.commit()
    return {"message": "Product removed"}

@router.get("/user/products")
def get_user_products(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    user_id = current_user.id
    user_products = db.query(UserProduct).filter(UserProduct.user_id == user_id).all()
    result = []
    for item in user_products:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        result.append({
            "product_id": product.id,
            "product_name": product.name
        })
    return result

@router.get("/products")
def get_products(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    user_id = current_user.id
    products = db.query(Product).all()
    result = []
    for product in products:
        is_selected = db.query(UserProduct).filter(UserProduct.user_id == user_id, UserProduct.product_id == product.id).first() is not None
        result.append({
            "product_id": product.id,
            "product_name": product.name,
            "is_selected": is_selected
        })
    return result