import React from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import ProductForm from "../../components/productform";

import { addProduct } from "../../services/adminproductservices";

const AddProduct = () => {

    const navigate = useNavigate();

    const initialData = {
        name: "",
        brand: "",
        category: "",
        type: "",
        price: "",
        originalPrice: "",
        discount: "",
        rating: "",
        reviews: "",
        image: [],
        description: "",
        features: "",
        stock: "",
        featured: false,
        isNewArrival: false
    };

    const handleSubmit = async (formData) => {
        try {
            const newProduct = new FormData();

            const features = formData.features
                .split(",")
                .map((feature) => feature.trim())
                .filter(Boolean);

            const productData = {
                name: formData.name,
                brand: formData.brand,
                category: formData.category,
                type: formData.type,
                price: Number(formData.price),
                originalPrice: Number(formData.originalPrice),
                discount: Number(formData.discount),
                rating: Number(formData.rating),
                reviews: Number(formData.reviews),
                description: formData.description,
                stock: Number(formData.stock),
                featured: formData.featured,
                isNewArrival: formData.isNewArrival,
                deleted: false
            };

            Object.entries(productData).forEach(([key, value]) => {
                newProduct.append(key, value);
            });

            features.forEach((feature, index) => {
                newProduct.append(`features[${index}]`, feature);
            });

            formData.selectedImages.forEach((image) => {
                newProduct.append("images", image);
            });

            await addProduct(newProduct);

            toast.success("New product added");

            navigate("/admin/product");

        } catch (error) {
            console.log(error);
            toast.error(error.response?.data?.message || "Failed to add product");
        }
    };


    return (
        <div className="min-h-screen bg-gray-100 p-6">

            <div className="max-w-5xl mx-auto">

                <h1 className="text-2xl font-bold mb-6">
                    Add Product
                </h1>

                <div className="bg-white rounded-lg shadow p-6">

                    <ProductForm
                        initialData={initialData}
                        onSubmit={handleSubmit}
                        onCancel={()=>navigate("/admin/product")}
                        buttonText="Add Product"
                    />

                </div>

            </div>

        </div>
    );
};

export default AddProduct;