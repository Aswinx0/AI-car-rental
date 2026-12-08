import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAppContext } from '../../context/AppContext'

const OwnerLogin = () => {
    const {axios, loginWithToken, navigate} = useAppContext()
    const [state, setState] = useState("login")
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")

    const submitHandler = async (event)=>{
        event.preventDefault()
        try {
            const action = state === "register" ? "register" : "login"
            const payload = state === "register" ? {name, email, password} : {email, password}
            const {data} = await axios.post(`/api/user/owner/${action}`, payload)

            if(data.success){
                await loginWithToken(data.token)
                navigate('/owner')
            }else{
                toast.error(data.message)
            }
        } catch (error) {
            toast.error(error.message)
        }
    }

    return (
        <div className="min-h-screen flex items-center bg-light text-sm text-gray-600">
            <form onSubmit={submitHandler} className="flex flex-col gap-4 m-auto items-start p-8 py-12 w-80 sm:w-[352px] rounded-lg shadow-xl border border-gray-200 bg-white">
                <p className="text-2xl font-medium m-auto">
                    <span className="text-primary">Owner</span> {state === "login" ? "Login" : "Sign Up"}
                </p>
                {state === "register" && (
                    <div className="w-full">
                        <p>Name</p>
                        <input value={name} onChange={(event)=>setName(event.target.value)} placeholder="Owner or business name" className="border border-gray-200 rounded w-full p-2 mt-1 outline-primary" type="text" required />
                    </div>
                )}
                <div className="w-full">
                    <p>Email</p>
                    <input value={email} onChange={(event)=>setEmail(event.target.value)} placeholder="owner@example.com" className="border border-gray-200 rounded w-full p-2 mt-1 outline-primary" type="email" required />
                </div>
                <div className="w-full">
                    <p>Password</p>
                    <input value={password} onChange={(event)=>setPassword(event.target.value)} placeholder="At least 8 characters" className="border border-gray-200 rounded w-full p-2 mt-1 outline-primary" type="password" required />
                </div>
                {state === "register" ? (
                    <p>Already have an owner account? <button type="button" onClick={()=>setState("login")} className="text-primary cursor-pointer">Login here</button></p>
                ) : (
                    <p>New owner? <button type="button" onClick={()=>setState("register")} className="text-primary cursor-pointer">Create an owner account</button></p>
                )}
                <button className="bg-primary hover:bg-blue-800 transition-all text-white w-full py-2 rounded-md cursor-pointer">
                    {state === "register" ? "Create Owner Account" : "Owner Login"}
                </button>
                <Link to="/" className="text-primary m-auto">Back to website</Link>
            </form>
        </div>
    )
}

export default OwnerLogin
