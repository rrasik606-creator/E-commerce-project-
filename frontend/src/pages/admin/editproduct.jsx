import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";

import ProductForm from "../../components/productform";

import {
    getSingleProduct,
    updateProduct
} from "../../services/adminproductservices";


const EditProduct = () => {

    const navigate = useNavigate();
    const { id } = useParams();

    const [formData, setFormData] = useState(null);

    useEffect(() => {

        const fetchProduct = async () => {

            try {

                const data = await getSingleProduct(id);

                const product = data.product

                if (!product) {
                    navigate("/admin/product");
                    return;
                }

                setFormData({
                    name: product.name || "",
                    brand: product.brand || "",
                    category: product.category || "",
                    type: product.type || "",
                    price: product.price || "",
                    originalPrice: product.originalPrice || "",
                    discount: product.discount || "",
                    rating: product.rating || "",
                    reviews: product.reviews || "",

                    image : product.image || [],

                    description: product.description || "",

                    features: Array.isArray(product.features)
                        ? product.features.join(", ")
                        : product.features || "",

                    stock: product.stock || "",

                    featured: product.featured || false,
                    isNewArrival: product.isNewArrival || false
                });

            } catch (error) {

                console.log(error);
                toast.error(error.response?.data?.message||"Failed to load product")

            }
        };

        fetchProduct();

    }, [id, navigate]);



    const handleSubmit = async (formData) => {
        try {
            const updatedProduct = new FormData();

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
                isNewArrival: formData.isNewArrival
            };

            Object.entries(productData).forEach(([key, value]) => {
                updatedProduct.append(key, value);
            });

            // Send features as an array using indexed fields
            features.forEach((feature, index) => {
                updatedProduct.append(`features[${index}]`, feature);
            });

            // Send newly selected image files
            formData.selectedImages.forEach((image) => {
                updatedProduct.append("images", image);
            });

            await updateProduct(id, updatedProduct);

            toast.success("Product updated");

            navigate("/admin/product");

        } catch (error) {
            console.log(error);
            toast.error(error.response?.data?.message || "Failed to update product");
        }
    };



    if (!formData) {
        return (
            <div className="min-h-screen bg-gray-100 p-6">

                <div className="max-w-5xl mx-auto">

                    <p>Loading product...</p>

                </div>

            </div>
        );
    }


    return (
        <div className="min-h-screen bg-gray-100 p-6">

            <div className="max-w-5xl mx-auto">

                <h1 className="text-2xl font-bold mb-6">
                    Edit Product
                </h1>

                <div className="bg-white rounded-lg shadow p-6">

                    <ProductForm
                        initialData={formData}
                        onSubmit={handleSubmit}
                        onCancel={() => navigate("/admin/product")}
                        buttonText="Update Product"
                    />

                </div>

            </div>

        </div>
    );
};

export default EditProduct;