<?php

namespace App\Http\Requests\Places;

class StorePlaceRequest extends PlaceRequest
{
    protected function ignoredPlaceId(): ?int
    {
        return null;
    }
}
