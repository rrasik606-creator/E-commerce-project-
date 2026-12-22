import React from 'react'
import { Heart } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import useWishlist from '../hooks/useWishlist'

const Productcrd = ({product}) => {

    const navigate = useNavigate()

    const {
        isWishlisted,
        handleWishlist,
        addWishlistMutation,
        deleteWishlistMutation
    } = useWishlist(product)


    return (
        <div
            onClick={() => navigate(`/products/${product._id}`)}
            className='w-full bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-lg transition duration-300'
        >

            {/* img section */}
            <div className='relative m-4 h-[350px] rounded-2xl bg-gray-100 overflow-hidden'>

                {/* isNewArrival badge */}
                {/* {product.isNewArrival && (
                    <span className='absolute top-5 left-5 z-10 bg-green-600 text-white px-4 py-2 rounded-full text-sm font-semibold'>
                        New
                    </span>
                )} */}

                {/* wishlist button */}
                <button
                    className='absolute top-5 right-5 z-10 w-11 h-11 bg-white rounded-full flex items-center justify-center shadow-sm hover:bg-gray-100 transition'
                    onClick={handleWishlist}
                    disabled={
                        addWishlistMutation.isPending ||
                        deleteWishlistMutation.isPending
                    }
                >
                    <Heart
                        size={22}
                        strokeWidth={1.8}
                        className={
                            isWishlisted
                                ? 'fill-red-500 text-red-500'
                                : 'text-gray-400'
                        }
                    />
                </button>

                {/* product image */}
                <img
                    src={product.image[0]}
                    alt={product.name}
                    className='w-full h-full object-contain p-8 hover:scale-105 transition duration-500'
                />

            </div>

            {/* product information */}
            <div className='px-6 pb-6'>

                {/* brand */}
                <p className='text-sm font-semibold tracking-[0.25em] text-gray-500 uppercase'>
                    {product.brand}
                </p>

                {/* product name */}
                <h2 className='text-xl font-semibold text-gray-900 mt-2'>
                    {product.name}
                </h2>

                {/* stock */}
                {
                    product.stock>0?(
                        <p className='text-green-600 font-medium mt-2'>
                            In Stock
                        </p>
                    ):(
                        <p className='text-red-600 font-medium mt-2'>
                            Out of Stock
                        </p>
                    )
                }

                {/* product price */}
                <div className='flex items-center flex-wrap gap-3 mt-4'>

                    {/* discount price */}
                    <span className='text-2xl font-bold text-gray-900'>
                        ₹{product.price.toLocaleString()}
                    </span>

                    {/* actual price */}
                    <span className='text-base text-gray-400 line-through'>
                        {product.originalPrice.toLocaleString()}
                    </span>

                    {/* discount */}
                    <span className='text-xs font-semibold text-green-600 bg-green-50 px-3 py-1.5 rounded-full'>
                        {product.discount}% OFF
                    </span>

                </div>

            </div>

        </div>
    )
}

export default Productcrd