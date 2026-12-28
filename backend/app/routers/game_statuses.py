from fastapi import APIRouter, HTTPException, status
from typing import List
from app.schemas import (
    GameStatusResponse,
    ErrorResponse
)
from app.database import (
    get_all_game_statuses,
    get_game_status_by_id,
    get_game_status_by_code,
    get_active_game_statuses
)

router = APIRouter()


@router.get(
    "/",
    response_model=List[GameStatusResponse],
    responses={
        500: {"model": ErrorResponse, "description": "Server error"}
    }
)
async def list_statuses(active_only: bool = False):
    """
    List all game statuses.
    
    Optional filters:
    - **active_only**: If True, only return active statuses
    """
    try:
        if active_only:
            statuses = get_active_game_statuses()
        else:
            statuses = get_all_game_statuses()
        
        return [GameStatusResponse(**s) for s in statuses]
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve game statuses: {str(e)}"
        )


@router.get(
    "/{status_id}",
    response_model=GameStatusResponse,
    responses={
        404: {"model": ErrorResponse, "description": "Status not found"},
        500: {"model": ErrorResponse, "description": "Server error"}
    }
)
async def get_status(status_id: int):
    """
    Get a specific game status by ID.
    
    - **status_id**: The ID of the status to retrieve
    """
    try:
        status = get_game_status_by_id(status_id)
        
        if not status:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Game status with ID {status_id} not found"
            )
        
        return GameStatusResponse(**status)
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve game status: {str(e)}"
        )


@router.get(
    "/code/{status_code}",
    response_model=GameStatusResponse,
    responses={
        404: {"model": ErrorResponse, "description": "Status not found"},
        500: {"model": ErrorResponse, "description": "Server error"}
    }
)
async def get_status_by_code(status_code: str):
    """
    Get a specific game status by code.
    
    - **status_code**: The code of the status to retrieve (e.g., "developed")
    """
    try:
        status = get_game_status_by_code(status_code)
        
        if not status:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Game status with code '{status_code}' not found"
            )
        
        return GameStatusResponse(**status)
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve game status: {str(e)}"
        )
