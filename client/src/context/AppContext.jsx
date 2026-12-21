//context api
import { createContext, useContext, useEffect, useState } from "react";
import axios from 'axios'
import {toast} from 'react-hot-toast'
import { useNavigate } from "react-router-dom";

axios.defaults.baseURL = import.meta.env.VITE_BASE_URL

export const AppContext = createContext();

export const AppProvider = ({ children })=>{

    const navigate = useNavigate()
    const currency = import.meta.env.VITE_CURRENCY

    const [token, setToken] = useState(null)
    const [user, setUser] = useState(null)
    const [isOwner, setIsOwner] = useState(false)
    const [showLogin, setShowLogin] = useState(false)
    const [authLoading, setAuthLoading] = useState(true)
    const [pickupDate, setPickupDate] = useState('')
    const [returnDate, setReturnDate] = useState('')

    const [cars, setCars] = useState([])

    const loginWithToken = async (newToken)=>{
        setAuthLoading(true)
        localStorage.setItem('token', newToken)
        axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`
        setToken(newToken)

        try {
            const {data} = await axios.get('/api/user/data')
            if(!data.success){
                throw new Error(data.message || 'Unable to load account')
            }
            setUser(data.user)
            setIsOwner(data.user.role === 'owner')
            return data.user
        } catch (error) {
            localStorage.removeItem('token')
            axios.defaults.headers.common['Authorization'] = ''
            setToken(null)
            setUser(null)
            setIsOwner(false)
            throw error
        } finally {
            setAuthLoading(false)
        }
    }

    // Function to check if user is logged in
    const fetchUser = async ()=>{
        try {
           const {data} = await axios.get('/api/user/data')
           if (data.success) {
            setUser(data.user)
            setIsOwner(data.user.role === 'owner')
           }else{
            navigate('/')
           }
        } catch (error) {
            // Only show a user-facing error for unexpected failures
            if (error.response) {
                console.error('fetchUser error', error.response.status, error.response.data)
            } else {
                toast.error(error.message)
            }
        } finally {
            setAuthLoading(false)
        }
    }
    // Function to fetch all cars from the server

    const fetchCars = async () =>{
        try {
            const {data} = await axios.get('/api/user/cars')
            data.success ? setCars(data.cars) : toast.error(data.message)
        } catch (error) {
            // Avoid showing a toast for 404s on initial load; log for debugging
            if (error.response) {
                console.error('fetchCars error', error.response.status, error.response.data)
            } else {
                toast.error(error.message)
            }
        }
    }

    // Function to log out the user
    const logout = ()=>{
        localStorage.removeItem('token')
        setToken(null)
        setUser(null)
        setIsOwner(false)
        axios.defaults.headers.common['Authorization'] = ''
        toast.success('You have been logged out')
    }


    // useEffect to retrieve the token from localStorage
    useEffect(()=>{
        const savedToken = localStorage.getItem('token')
        if(savedToken){
            axios.defaults.headers.common['Authorization'] = `Bearer ${savedToken}`
            setToken(savedToken)
            fetchUser()
        } else {
            setAuthLoading(false)
        }
        fetchCars()
    },[])

    const value = {
        navigate, currency, axios, user, setUser,
        token, setToken, isOwner, setIsOwner, authLoading, loginWithToken, fetchUser, showLogin, setShowLogin, logout, fetchCars, cars, setCars,
        pickupDate, setPickupDate, returnDate, setReturnDate
    }

    return (
    <AppContext.Provider value={value}>
        { children }
    </AppContext.Provider>
    )
}

export const useAppContext = ()=>{
    return useContext(AppContext)
}